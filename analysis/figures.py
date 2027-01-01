"""
The numbers in a model's answer.

Now and then a model copies one wrong. Apple's page says "38 million
megawatt-hours", and a live report made "38 MWh" of it. So every number is
looked up in what the model was given to read, and what isn't there is taken out.
"""
import re
from collections import defaultdict
from collections.abc import Collection
from typing import NamedTuple

from quotes import sentences, tidy

_SCALES = {"thousand": 1e3, "million": 1e6, "billion": 1e9, "trillion": 1e12,
           "万": 1e4, "萬": 1e4, "亿": 1e8, "億": 1e8}
# Short ones can mean something else, such as metres. So 38 m is 38 or 38 million
_SHORT = {"k": 1e3, "m": 1e6, "mn": 1e6, "b": 1e9, "bn": 1e9, "tn": 1e12, "kt": 1e3, "mt": 1e6, "gt": 1e9,
          "gw": 1e3, "gwh": 1e3, "twh": 1e6}
_TIMES = {word: (times,) for word, times in _SCALES.items()} | {word: (1.0, times) for word, times in _SHORT.items()}
_UNIT = re.compile(rf"[\s-]?(?:(?P<scale>{'|'.join(_SCALES)})|(?P<short>{'|'.join(_SHORT)})(?=\b|co)"
                   r"|(?P<percent>%|per\s?cent))", re.IGNORECASE)
_ABBREVIATED = re.compile(r"[kmgt]wh?|kg|t|l|ha|km")

_DIGITS = r"\d+(?:[.,]\d+)*"
_SPACED = r"(?<!\d)\d{1,3}(?:[ '’]\d{3})+(?!\d)"        # 1 240 000
_YEAR = r"(?<!\d)(?:19|20)\d\d(?!\d)"
# In an answer, but not the digits in CO2, COVID-19, 62/100, 20th and 1.5°C
_NUMBER = re.compile(rf"(?<![\w.,/])(?<!\w-)(?:{_SPACED}|{_DIGITS})(?![.,]?\d|(?:st|nd|rd|th)\b|\s?(?:°|degrees))")

# What a page can say in words: two million, half, by the end of the decade, FY25
_COUNTS = {"half a": "0.5", "a": "1"} | {word: str(n) for n, word in enumerate(
    ("one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"), 1)}
_COUNT = re.compile(rf"\b(?:{'|'.join(_COUNTS)})(?=[ -](?:thousand|million|billion|trillion))", re.IGNORECASE)
_IN_WORDS = {
    r"hal(?:f|v\w+)": "50%", r"(?:a|one)[ -]third": "33.3%", r"two[ -]thirds": "66.7%",
    r"(?:a|one)[ -]quarter": "25%", r"three[ -]quarters": "75%", r"all|every|fully|entire(?:ly)?": "100%",
    r"decade": "2030", r"mid-century|middle of the century": "2050",
}
_SHORT_YEAR = re.compile(r"(?:\bFY ?|\b20\d\d[/–-])(\d\d)\b(?!-)", re.IGNORECASE)

# A year that is said to be missing can't be on the page: no goals for 2040, a 2040 goal is not given
_MISSING = re.compile(r"\b(?:no|not|nor|none|never|neither|without|lack\w*|missing|absen\w+|omit\w*|fail\w*)\b|n['’]t\b",
                      re.IGNORECASE)
_IS_MISSING = re.compile(r"\b(?:missing|absent|not (?:given|mentioned|disclosed|named|stated|provided|included|set|"
                         r"specified|defined))\b", re.IGNORECASE)
_ANOTHER_POINT = re.compile(r";|\b(?:but|yet|while|although|though|whereas|however)\b", re.IGNORECASE)
_LABEL = re.compile(r"\b(?:[A-Z][A-Z&]+s?|Category|Fortune|Goal)\s$")      # ISO 14001, S&P 500
_GOES_ON = re.compile(r"\s?(?:[-–,]|to|and|or)\s?\d")       # 10 to 15%: the second number says what they are
_UP_TO = 12     # smaller ones count what the model sees: 3 of 5 claims, the past 12 months
_ASIDE = re.compile(r"\s?\([^()]*\)|\s?—[^—]*—\s?")


class _Number(NamedTuple):
    digits: list[float]                 # what they can mean: 1,234 million is also 1.234 million in some countries
    unit: str                           # "scale" (million), "short" (m, Mt), "percent" or ""
    values: list[tuple[float, float]]   # with the unit, and how far off a rounded number may be
    then: str                           # the word after it


class _Page:
    """The numbers in what the model was given to read, each with the words that come after it."""
    def __init__(self):
        self.amounts, self.percentages = defaultdict(set), defaultdict(set)
        self.scaled = defaultdict(set)      # the 38 of "38 million"


def _plain(text: str) -> str:
    return re.sub("[\u2010\u2011]", "-", tidy(text))       # models like the hyphen that doesn't break


def _number(found: re.Match) -> _Number:
    unit = _UNIT.match(found.string, found.end())
    name, word = (unit.lastgroup, unit[unit.lastgroup].lower()) if unit else ("", "")
    *front, last = re.split(r"[.,]", re.sub(r"[ '’]", "", found[0]))
    steps = {}      # what the digits can mean, and one step of the last one
    if not front or len(last) == 3:
        steps[float("".join([*front, last]))] = 1.0
    if front and (len(last) != 3 or len(front) == 1 and unit):
        steps[float(f"{''.join(front)}.{last}")] = 10.0 ** -len(last)
    values = []
    for times in _TIMES.get(word, (1.0,)):
        for digits, step in steps.items():
            value = digits * times
            values.append((value, max(step * times, value / 20 if value >= 100 and name != "percent" else 0)))
    then = re.compile(r"\W*(\w*)").match(found.string, unit.end() if unit else found.end())
    return _Number(list(steps), name, values, then[1].lower())


def _read(given: str) -> _Page:
    text = _COUNT.sub(lambda count: _COUNTS[count[0].lower()], _plain(given))
    in_words = [figure for words, figure in _IN_WORDS.items() if re.search(rf"\b(?:{words})\b", text, re.IGNORECASE)]
    text = " ; ".join([text, *in_words, *(f"20{year}" for year in _SHORT_YEAR.findall(text))])
    page = _Page()
    for pattern in (_DIGITS, _SPACED, _YEAR):
        for number in map(_number, re.finditer(pattern, text)):
            for value, _ in number.values:
                (page.percentages if number.unit == "percent" else page.amounts)[value].add(number.then)
            for digits in number.digits if number.unit == "scale" else ():
                page.scaled[digits].add(number.then)
    return page


def _has_lost_its_scale(number: _Number, page: _Page) -> bool:
    """17 gallons, when the page has 17 billion gallons. It can have the iPhone 17 as well."""
    def is_same(unit: str, other: str) -> bool:     # also MWh and megawatt-hours
        return unit == other != "" or unit[:1] == other[:1] and bool(
            _ABBREVIATED.fullmatch(unit) or _ABBREVIATED.fullmatch(other))

    return any(is_same(number.then, then) for digits in number.digits for then in page.scaled.get(digits, ())
               if number.then not in page.amounts.get(digits, ()))


def _is_wrong(found: re.Match, page: _Page, points: Collection[int]) -> bool:
    number = _number(found)
    before, after = found.string[:found.start()], found.string[found.end():]
    if not number.unit and re.fullmatch(_YEAR, found[0]):
        return float(found[0]) not in page.amounts and not (
            _MISSING.search(_ANOTHER_POINT.split(before)[-1]) or _IS_MISSING.search(_ANOTHER_POINT.split(after)[0]))

    # In a table, the % or "million tonnes" can stand far from its numbers
    known = [*page.amounts, *page.percentages] if number.unit == "percent" else page.amounts
    is_there = any(abs(value - other) < off for value, off in number.values for other in known)
    is_scaled = any(digits in page.scaled for digits in number.digits)
    if number.unit == "percent":
        return not is_there
    if number.unit == "scale":
        return not is_there and (is_scaled or not any(digits in page.amounts for digits in number.digits))
    if number.unit == "short":
        return not (is_there or is_scaled)

    if _LABEL.search(before) or _GOES_ON.match(after):
        return False
    if _has_lost_its_scale(number, page):
        return True
    is_count = found[0].isdigit() and float(found[0]) <= _UP_TO
    return not (is_there or is_count or any(digits in points for digits in number.digits))


def only_true_figures(text: str, given: str, points: Collection[int] = ()) -> str:
    """
    The text without the sentences that have a number that doesn't stand in what
    was given. An aside goes alone, because "concrete figures (38 MWh in 2025)"
    still says something without it. `points` are those of the report, which the
    model may name as well.
    """
    page = _read(given)

    def is_wrong(part: str) -> bool:
        return any(_is_wrong(found, page, points) for found in _NUMBER.finditer(_plain(part)))

    def checked(aside: re.Match) -> str:
        return aside[0] if not is_wrong(aside[0]) else " " if "—" in aside[0] else ""

    kept = []
    for sentence in sentences(tidy(text)):
        if is_wrong(sentence):
            print(f"It has a number that is not in the text, so taken out: {sentence}")
            sentence = _ASIDE.sub(checked, sentence)
        if not is_wrong(sentence):
            kept.append(sentence)
    left = " ".join(kept)
    return text if left == tidy(text) else left
