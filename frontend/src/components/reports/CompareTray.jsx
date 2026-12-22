// The tray at the bottom of the screen: which reports are picked, and Compare.
import { useLayoutEffect, useRef } from "react";
import { navigate } from "../../router.jsx";
import { compareAddress, pickedNames } from "../../lib/reportRows.js";
import { PICK_FORM } from "./ReportRow.jsx";

/** The page keeps this much room below its footer, and the notice stands above it. */
function useTrayHeight(tray) {
  useLayoutEffect(() => {
    const root = document.documentElement;
    const measure = () => {
      root.style.setProperty("--tray", `${tray.current.offsetHeight}px`);
      // The tray may have come up over the checkbox that was just ticked by keyboard.
      document.querySelector(".r-pick :focus-visible")?.scrollIntoView({ block: "nearest" });
    };
    measure();
    const watcher = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    watcher?.observe(tray.current);
    return () => {
      watcher?.disconnect();
      root.style.removeProperty("--tray");
    };
  }, [tray]);
}

/** @param picked up to two rows, the one picked first in front */
export function CompareTray({ picked, onClear }) {
  const tray = useRef(null);
  useTrayHeight(tray);
  const two = picked.length === 2;

  function compare(event) {
    event.preventDefault();
    if (two) navigate(compareAddress(picked[0].id, picked[1].id));
  }

  // The sentence is always on the page, empty at first: a screen reader only
  // announces a live region it already knows.
  return (
    <form className={picked.length ? "tray" : "tray empty"} id={PICK_FORM} onSubmit={compare} ref={tray}>
      <div className="wrap tray-in">
        <p role="status">
          {picked.length > 0 && (two ? pickedNames(picked) : `${pickedNames(picked)}. Pick one more to compare.`)}
        </p>
        {picked.length > 0 && (
          <div className="acts">
            {two && <button className="btn" type="submit">Compare</button>}
            <button className="quiet-btn" type="button" onClick={onClear}>Clear</button>
          </div>
        )}
      </div>
    </form>
  );
}
