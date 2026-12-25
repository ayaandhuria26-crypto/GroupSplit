"use client";

import { useEffect, useState, useTransition } from "react";
import { sendTestNotification, turnOffNotifications, turnOnNotifications } from "@/middle/push/actions";
import { primaryButton, smallButton } from "@/frontend/shared/styles";

type State = "checking" | "on" | "off" | "blocked" | "home-screen" | "impossible";

const FAILED = { ok: false, text: "That didn’t work. Please try again in a moment." };

// Notifications belong to a browser, not to an account, so only the browser
// itself knows if they are on.
export function NotificationSwitch({ publicKey }: { publicKey: string }) {
  const [state, setState] = useState<State>("checking");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [isBusy, startWork] = useTransition();

  useEffect(() => {
    void currentState().then(setState);
  }, []);

  // Runs one of the buttons. The browser or the internet can fail in any of them.
  const run = (work: () => Promise<void>) =>
    startWork(async () => {
      setMessage(null);
      try {
        await work();
      } catch (error) {
        console.error(error);
        setMessage(FAILED);
      }
    });

  async function turnOn() {
    if ((await Notification.requestPermission()) !== "granted") return setState(await currentState());
    await navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" });
    const { pushManager } = await navigator.serviceWorker.ready;
    const { endpoint, keys } = (await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey })).toJSON();
    const isSaved = await turnOnNotifications({ endpoint: endpoint ?? "", p256dh: keys?.p256dh ?? "", auth: keys?.auth ?? "" });
    if (!isSaved) return setMessage(FAILED);
    setState("on");
    setMessage({ ok: true, text: "Notifications are on for this device." });
  }

  async function turnOff() {
    const subscription = await findSubscription();
    if (subscription) {
      await subscription.unsubscribe();
      await turnOffNotifications(subscription.endpoint);
    }
    setState("off");
    setMessage({ ok: true, text: "Notifications are off for this device." });
  }

  async function test() {
    setMessage((await sendTestNotification()) ? { ok: true, text: "Sent. It can take a few seconds." } : FAILED);
  }

  return (
    <>
      <p>
        Get a notification on this phone or laptop when a teammate asks about your task, mentions you or is stuck, when a
        task is due, and when your group looks for a time to meet or picks one. Never between 9 at night and 8 in the
        morning.
      </p>

      {state === "home-screen" && (
        <p className="mt-4 rounded-lg bg-highlight px-4 py-3 font-medium">
          On an iPhone or iPad, add GroupSplit to your home screen first: press Share, then &ldquo;Add to Home
          Screen&rdquo;. Open it from there and come back to this page.
        </p>
      )}
      {state === "blocked" && (
        <p className="mt-4 rounded-lg bg-highlight px-4 py-3 font-medium">
          This browser blocks notifications from GroupSplit. You can allow them in the browser&rsquo;s settings for this
          site.
        </p>
      )}
      {state === "impossible" && <p className="mt-4 text-muted">This browser can&rsquo;t show notifications.</p>}

      <div className="mt-5 flex flex-wrap gap-2">
        {(state === "off" || state === "checking") && (
          <button type="button" onClick={() => run(turnOn)} disabled={isBusy || state === "checking"} className={primaryButton}>
            {isBusy ? "One moment…" : "Turn on for this device"}
          </button>
        )}
        {state === "on" && (
          <>
            <button type="button" onClick={() => run(test)} disabled={isBusy} className={smallButton}>
              Send me one now
            </button>
            <button type="button" onClick={() => run(turnOff)} disabled={isBusy} className={smallButton}>
              Turn off
            </button>
          </>
        )}
      </div>
      <p role="status" className={`font-medium ${message?.ok ? "text-good" : "text-bad"}`}>
        {message && <span className="mt-3 block">{message.text}</span>}
      </p>
    </>
  );
}

async function currentState(): Promise<State> {
  const isPossible = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  // An iPhone only offers them to sites on the home screen.
  if (!isPossible) return /iPhone|iPad/.test(navigator.userAgent) ? "home-screen" : "impossible";
  if (Notification.permission === "denied") return "blocked";
  return Notification.permission === "granted" && (await findSubscription()) ? "on" : "off";
}

async function findSubscription(): Promise<PushSubscription | null> {
  const registration = await navigator.serviceWorker.getRegistration();
  return (await registration?.pushManager.getSubscription()) ?? null;
}
