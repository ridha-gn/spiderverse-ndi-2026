// The hidden « Casse-site » mode is started by typing « casse » on any page of the museum, or by this
// event (the button offered once the wall has fallen). While it runs, <html data-casse-site="on">.

export const CASSE_EVENT = "musee:casse-site";
export const SECRET = "casse";

export const isSmashing = () => typeof document !== "undefined" && document.documentElement.dataset.casseSite === "on";

/** Asks the layout's listener to start the mode on the current page. */
export const startCasseSite = () => window.dispatchEvent(new Event(CASSE_EVENT));
