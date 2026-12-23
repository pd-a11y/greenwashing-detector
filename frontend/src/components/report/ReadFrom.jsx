// Which pages of the company a live check read, as part of a sentence.
import { Fragment } from "react";

const inARow = links => links.map((link, index) => <Fragment key={link.key}>{index > 0 && ", "}{link}</Fragment>);

/** " Read from ikea.com.", or " Read from ikea.com (page 1, page 2)." Every page is a link. */
export function ReadFrom({ pages, onPaper = false }) {
  if (pages.length === 0) return null;
  const link = (href, words, of = "") => (onPaper
    ? <a key={href} href={href}>{words}</a>
    : <a key={href} href={href} target="_blank" rel="noopener noreferrer">{words}<span className="vh">{of} (new tab)</span></a>);
  const site = ({ name, links }) => (links.length === 1
    ? link(links[0], name)
    : <Fragment key={name}>{name} ({inARow(links.map((href, index) => link(href, `page\u00a0${index + 1}`, ` of ${name}`)))})</Fragment>);
  return <> Read from {inARow(pages.map(site))}.</>;
}
