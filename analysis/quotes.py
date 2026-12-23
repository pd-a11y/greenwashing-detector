"""
The quotes in a model's answer.

Models put words in quotation marks that nobody wrote: a sentence made shorter,
or an example from their own instructions. A reader takes them for the company's
words. Telling the models not to do it changed nothing. So every quote is looked
up in what the model was given to read, and what isn't there is taken out.
"""
import re
import unicodedata

# The last two are not the apostrophes in "the company's" and "suppliers' data"
_QUOTE = r"""(?:"[^"]+"|“[^”]+”|„[^“”]+[“”]|«[^»]+»|(?<!\w)'\S.*?'(?!\w)|‘[^‘]+?’(?!\w))"""
_ROW = rf"{_QUOTE}(?:(?:\s*[,/]\s*|\s+)(?:(?:and|or)\s+)?{_QUOTE})*"
# phrases such as "…" and "…", or phrases, e.g. "…", or in brackets: phrases ("…", "…")
_LEAD = r"(?:such as|like|including|e\.g\.,?|for example,?|for instance,?)\s+"
_QUOTES = re.compile(rf"(?P<before>\s*\((?:{_LEAD})?|,?\s+{_LEAD})?(?P<row>{_ROW})(?P<after>\s*\)|,?\s+etc\.|,)?")
# What says something without its examples: "phrases like …", but not "a phrase like …" or "it sounds like …"
_SEVERAL = re.compile(r"(?<=\w{3})(?<!sound)(?<!look)(?<!read)(?<!feel)(?<!seem)s$|(?:language|wording|rhetoric)$",
                      re.IGNORECASE)
# Words that are said to be missing: no "…", doesn't mention any "…", no labels such as "…"
_MISSING = re.compile(
    r"(?:\b(?:no|without|lack(?:s|ing)?)|(?:\bnot|n['’]t|\bnever|\bwithout)\s(?:mention|nam|say|stat|us|includ|contain|"
    r"list|giv|provid|report|disclos|cit)(?:e|ing)?)(?:\s(?:any|an?|the|its|mention|reference|of|to|terms?|words?))*$",
    re.IGNORECASE)
_NO_SUCH = re.compile(r"\bno(?:\s[\w-]+){1,2}$", re.IGNORECASE)
_SENTENCE_END = re.compile(r"""(?<=[.!?])\s+|(?<=[.!?]["”'’)])\s+(?=["“'‘(]?[A-Z0-9])""")
_ABBREVIATION = re.compile(r"(?:\b(?:(?:[a-z]\.)*[a-z]|approx|co|corp|etc|inc|incl|ltd|no|vs)|\.\.)\.$", re.IGNORECASE)
_GONE, _SPACE = "\0", "\1"     # where a quote was, and a space in one that stays


def words(text: str) -> str:
    """Only the words, so that capitals, line ends and punctuation make no difference."""
    text = unicodedata.normalize("NFKC", text).replace("\u00ad", "").casefold()    # a soft hyphen
    return " ".join(re.findall(r"[\w%]+", re.sub(r"\s?(?:%|per\s?cent\b)", "%", text)))


def stands_in(quote: str, given: str) -> bool:
    """Whether its words follow one another in the words() of a text. "…" may stand for some left out."""
    parts = (words(part) for part in re.split(r"…|\.{3}", quote))
    return all(re.search(rf"(?<![a-z0-9]){re.escape(part)}(?![a-z0-9])", given) for part in parts if part)


def _tidy(text: str) -> str:
    return " ".join(text.split())       # a long run of spaces would keep the search busy


def quotes_in(text: str) -> list[str]:
    """The words in quotation marks, without the marks."""
    quotes = (quote[1:-1] for found in _QUOTES.finditer(_tidy(text)) for quote in re.findall(_QUOTE, found["row"]))
    return [quote for quote in quotes if words(quote)]


def without_quotes(text: str) -> str:
    return _QUOTES.sub(" ", _tidy(text))


def _sentences(text: str) -> list[str]:
    sentences = [""]
    for part in _SENTENCE_END.split(text):
        if _ABBREVIATION.search(sentences[-1][-12:]):
            sentences[-1] += f" {part}"
        else:
            sentences.append(part)
    return sentences[1:]


def only_true_quotes(text: str, given: str) -> str:
    """
    The text without the quotes that don't stand in what was given. Of several
    examples, only those go, or all of them, because "vague phrases such as …"
    still says something without. Any other sentence with such a quote is about
    words that nobody wrote, so the whole sentence goes. A quote stays when the
    sentence says that these words are missing.
    """
    given, tidy = words(given), _tidy(text)

    def check(found: re.Match) -> str:
        before, row, after = found["before"] or "", found["row"], found["after"] or ""
        ahead = tidy[max(0, found.start() - 80):found.start()].rstrip()
        quotes = re.findall(_QUOTE, row)
        true = [quote for quote in quotes if stands_in(quote, given)]
        if len(true) == len(quotes) or _MISSING.search(ahead) or before and _NO_SUCH.search(ahead):
            return found[0].replace(" ", _SPACE)
        print(f"Not in the text, so taken out: {', '.join(quote for quote in quotes if quote not in true)}")
        # The full stop or comma in "…green future." belongs to the sentence
        end = re.search(r"([.,]?)\W$", quotes[-1])[1] if quotes[-1] not in true else ""
        after = after or end
        if before and true:
            *others, last = (re.sub(r",(?=\W$)", "", quote) for quote in true)
            joint = " or " if re.search(r"\bor\b", re.sub(_QUOTE, "", row)) else " and "
            return (before + (", ".join(others) + joint + last if others else last) + after).replace(" ", _SPACE)
        if "(" in before and ")" in after:
            return ""
        stands_without = before and (re.search(r"e\.g|for", before) or _SEVERAL.search(ahead))
        if not stands_without or "(" in before or "etc" in after:
            return _GONE + after
        return "" if before.startswith(after) else after     # one comma of two is enough

    checked = _QUOTES.sub(check, tidy)
    if checked.replace(_SPACE, " ") == tidy:
        return text
    return " ".join(sentence for sentence in _sentences(checked) if _GONE not in sentence).replace(_SPACE, " ")
