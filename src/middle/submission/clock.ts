export class TimeIsUpError extends Error {
  constructor() {
    super("This took too long");
    this.name = "TimeIsUpError";
  }
}

export type Clock = {
  // The answer of the work, or a TimeIsUpError when the clock rings first.
  inTime<Answer>(work: () => Promise<Answer>): Promise<Answer>;
  stop(): void;
};

// The host stops everything after 60 seconds, even halfway. A clock that rings
// earlier leaves time to clean up and to say what happened.
export function startClock(milliseconds: number): Clock {
  let hasRung = false;
  let timer: NodeJS.Timeout;
  const ring = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      hasRung = true;
      reject(new TimeIsUpError());
    }, milliseconds);
  });
  // It may ring while nobody is waiting for it.
  ring.catch(() => {});

  return {
    async inTime(work) {
      if (hasRung) throw new TimeIsUpError();
      return Promise.race([work(), ring]);
    },
    stop: () => clearTimeout(timer),
  };
}
