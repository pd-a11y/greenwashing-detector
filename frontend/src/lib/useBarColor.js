import { useEffect } from "react";

/** On a phone the browser's own bar takes the colour of the page below it. @param token its name in tokens.css */
export function useBarColor(token) {
  useEffect(() => {
    const bar = document.querySelector('meta[name="theme-color"]');
    const before = bar.content;
    bar.content = getComputedStyle(document.documentElement).getPropertyValue(token).trim();
    return () => { bar.content = before; };
  }, [token]);
}
