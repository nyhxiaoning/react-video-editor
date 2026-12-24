import { Composition } from "remotion";
import { MotionVideo, COMPOSITION } from "./Video";

export function Root() {
  return <Composition id="Motion" component={MotionVideo} {...COMPOSITION} />;
}
