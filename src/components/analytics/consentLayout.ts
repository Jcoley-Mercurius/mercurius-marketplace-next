"use client";

import { useEffect, type RefObject } from "react";

/** Height of a page's own fixed bottom action, read by the analytics prompt so it sits above it. */
export const BOTTOM_ACTION_HEIGHT = "--page-bottom-action-height";
/** Present while a page keeps its primary action in a right-hand column on wide screens. */
export const SIDE_ACTION_ATTRIBUTE = "data-page-side-action";

/**
 * A page with its own primary action tells the analytics prompt where that action is, so the
 * prompt never covers it. Layout only: the prompt's wording and consent behaviour are unchanged.
 */
export function useKeepActionClearOfConsent(bar: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const root = document.documentElement;
    const element = bar.current;
    // A bar hidden by the wide layout measures 0, which leaves the prompt where it was.
    const publish = () => root.style.setProperty(BOTTOM_ACTION_HEIGHT, `${Math.ceil(element?.getBoundingClientRect().height ?? 0)}px`);
    publish();
    root.setAttribute(SIDE_ACTION_ATTRIBUTE, "");
    const observer = element && typeof ResizeObserver !== "undefined" ? new ResizeObserver(publish) : null;
    if (element) observer?.observe(element);
    return () => {
      observer?.disconnect();
      root.style.removeProperty(BOTTOM_ACTION_HEIGHT);
      root.removeAttribute(SIDE_ACTION_ATTRIBUTE);
    };
  }, [bar]);
}
