// Every factual claim shown to users must come from this file (CLAUDE.md §4.2).
// Filled on Thursday from the sponsor's resources. Never invent a fact: write
// TODO(source) and tell a human instead.

export type SourcedFact = {
  /** Stable id used by the UI, e.g. "fact-01". */
  id: string;
  /** The claim, in French, exactly as shown to users. */
  claim: string;
  /** Short French explanation shown after the answer. */
  explanation: string;
  source: {
    title: string;
    url: string;
  };
};

export const sources: SourcedFact[] = [];
