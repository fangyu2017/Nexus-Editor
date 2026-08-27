import { history, historyKeymap } from "@codemirror/commands";
import { keymap } from "@codemirror/view";

import type { NexusPlugin } from "@floatboat/nexus-core";

export interface HistoryPluginOptions {
  /**
   * Maximum time (in milliseconds) that adjacent changes can be apart and
   * still be grouped into a single undo step. Defaults to 500 (CodeMirror's
   * default). Pass 0 to make every change its own undo step.
   */
  newGroupDelay?: number;
  /**
   * Minimum number of history events to retain. Defaults to 100.
   */
  minDepth?: number;
}

export function createHistoryPlugin(options: HistoryPluginOptions = {}): NexusPlugin {
  const historyConfig = {
    ...(options.newGroupDelay !== undefined ? { newGroupDelay: options.newGroupDelay } : {}),
    ...(options.minDepth !== undefined ? { minDepth: options.minDepth } : {})
  };

  return {
    name: "plugin-history",
    cmExtensions: [history(historyConfig), keymap.of(historyKeymap)]
  };
}
