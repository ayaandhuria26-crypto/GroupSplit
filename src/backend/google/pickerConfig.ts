import "server-only";
import { required } from "../env";

// The Picker runs in the browser, so these two values are sent to it. That's
// expected: the API key is restricted to our site and the Picker API, and the
// project number only tells Google which app the picked files are granted to.
export type PickerConfig = {
  apiKey: string;
  appId: string;
};

export function pickerConfig(): PickerConfig {
  return {
    apiKey: required("GOOGLE_API_KEY", process.env.GOOGLE_API_KEY),
    appId: required("GOOGLE_PROJECT_NUMBER", process.env.GOOGLE_PROJECT_NUMBER),
  };
}
