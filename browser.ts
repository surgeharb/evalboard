import * as labels from "./labels";
import { pilots } from "./examples/pilots";
import { workspace, grade, asText } from "./workspace";
import { fromOmni } from "./connectors/omni";
import { fromLangSmith } from "./connectors/langsmith";
import sample from "./examples/omni.json";
Object.assign(globalThis, {
  Bench: {
    labels,
    pilots,
    workspace,
    grade,
    asText,
    fromOmni,
    fromLangSmith,
    sample,
  },
});
