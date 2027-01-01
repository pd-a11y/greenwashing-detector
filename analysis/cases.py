"""
Court cases that a company won.

The models read "lawsuit" and think of bad news. Two articles said that Apple
had won a case about its "carbon neutral" claims. Five answers out of five gave
it 12 to 20 points for them, and one said that Apple was losing. So the code
reads in the headlines who won, and the models don't get to see those articles.
"""
import re

from quotes import words

_COURT = r"(?:courts?|judges?|justices?|tribunal|panel|jury|regulator|watchdog)"
_SUIT = r"(?:lawsuits?|suits?|cases?|class actions?|complaints?)"
_ENDS = r"(?:dismiss(?:es|ed)|toss(?:es|ed)|throws out|threw out|rejects|rejected)"
_ENDED = r"(?:dismissed|tossed|thrown out|rejected)"
_KIND = r"(?:giant|firm|company|airline|maker|retailer|brand|group|producer)"
_LEGAL_FORM = r"(?: (?:group|holdings?|company|corporation|corp|co|inc|plc|ltd|limited|ag|se|sa|nv|air ?lines))"

# What a headline says when the company won. What isn't clear counts as not
# won: to hide a defeat would be worse than to miss a win.
_WINS = (
    # Apple wins US greenwashing case. Not: Shell wins right to appeal
    rf"(?:^|\b(?:as|how|why|{_KIND}) )NAME (?:wins|won(?! t\b)|prevails|prevailed|cleared|(?:beats|defeats)(?! (?:in|at|by)\b))"
    r"(?: (?!(?:after|amid|as|but|despite|while|approval|award|bid|chance|delay|leave|partial|pause|permission|right|round|time)\b)\w+){0,6}"
    rf" (?:{_SUIT}|litigation|appeal|ruling|court(?! approval)|dismissal)\b",
    # Court sides with Apple in greenwashing case. Not: with Apple critics
    rf"\b{_COURT}(?: \w+){{0,4}} (?:sides with|rules for|rules in favou?r of|clears)(?: {_KIND})? NAME(?= (?:in|over|on|after)\b|$)",
)
_DISMISSED = (
    # Judge dismisses greenwashing lawsuit against Delta. Not: dismisses evidence in lawsuit against Delta
    rf"\b{_COURT}(?: \w+){{0,4}} {_ENDS}(?: (?!(?:by|from|in|of|on|that|to)\b)\w+){{0,5}} (?:{_SUIT}|claims)"
    r"(?: against(?: \w+){0,5} NAME(?= (?:after|as|for|in|on|over)\b|$)| over NAME\b)",
    # Court dismisses Santos greenwashing case. Not: Santos case against activists
    rf"\b{_COURT}(?: \w+){{0,4}} {_ENDS} NAME(?! s\b)(?: \w+){{0,3}} {_SUIT}(?! (?:against|by)\b)",
    # Greenwashing lawsuit against Lululemon dismissed by federal court. Not: dismissed by Lululemon
    rf"\b{_SUIT} (?:against(?: \w+){{0,5}}|over) NAME(?: \w+){{0,5}} {_ENDED}\b(?! by (?!(?:\w+ ){{0,4}}{_COURT}))",
    # Nike greenwashing lawsuit thrown out
    rf"\bNAME(?! s\b)(?: \w+){{0,3}} {_SUIT}(?: (?:is|was|gets))? {_ENDED}\b(?! by (?!(?:\w+ ){{0,4}}{_COURT}))",
)
# Judge refuses to dismiss. Court rejects Delta's bid. Appeals court revives lawsuit that was dismissed
_GOES_ON = re.compile(
    r"\b(?:appeals?(?! court)|attempts?|bid|can t|declin\w*|den(?:y|ies|ied)|efforts?|fail\w*|motion|must|not|overturn\w*|"
    r"part|partly|partially|pleas?|refus\w*|reinstat\w*|request|revers\w*|reviv\w*|some|won t)\b")
# An article can tell of a defeat as well: wins in the US, after a German court ruled that the claim was misleading
_LOST = re.compile(
    r"\b(?:lose[sr]?|lost|guilty|convicted|fined|ban(?:s|ned)|settle\w*|ruled against|"
    r"(?:called|deemed|found|judged|ruled)(?: (?!not\b)\w+){0,6} (?:deceptive|illegal|misleading|unlawful))\b")


def _is_won(article: dict, company: str) -> bool:
    headline = article.get("title") or ""
    name = re.sub(rf"^the |{_LEGAL_FORM}+$", "", words(company))
    if not name or _LOST.search(words(f"{headline} {article.get('quote')}")):
        return False
    name = rf"{re.escape(name)}{_LEGAL_FORM}*"

    def says(patterns: tuple[str, ...], part: str) -> bool:
        return any(re.search(pattern.replace("NAME", name), part) for pattern in patterns)

    for part in map(words, re.split(r"[:;|]|\s[-–—]\s", headline)):
        before = re.split(rf"\b{name}\b", part)[0]
        if says(_WINS, part) and not re.search(r"\b(?:against|su(?:ed|es|ing)|versus|vs|v)\b", before):
            return True
        if says(_DISMISSED, part) and not _GOES_ON.search(words(headline)):
            return True
    return False


def without_won_cases(articles: list[dict], company: str) -> list[dict]:
    """The articles without those whose headline says that the company won, or that a case against it was dismissed."""
    return [article for article in articles if not _is_won(article, company or "")]
