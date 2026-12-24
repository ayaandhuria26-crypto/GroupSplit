import { beforeEach, describe, expect, it, vi } from "vitest";
import { createSupabaseAdminClient } from "../supabase/admin";
import { countDemoAccounts, createDemoAccounts, findDemoAccounts, listOldDemoAccounts } from "./accounts";

vi.mock("../supabase/admin");
vi.mock("../supabase/server");

const robin = { email: "robin@demo.invalid", name: "Robin Ellis", password: "used-once" };
const hannah = { email: "hannah@demo.invalid", name: "Hannah Brooks" };

// Somebody else is starting a demo at the same moment.
const OTHER = "robin-of-another-visit@demo.invalid";

let allowed: string[];
let made: string[];

const insert = vi.fn();
const remove = vi.fn();
const createUser = vi.fn();

beforeEach(() => {
  vi.resetAllMocks();
  allowed = [OTHER];
  made = [];
  insert.mockImplementation(async (rows: { email: string }[]) => {
    allowed.push(...rows.map(({ email }) => email));
    return { error: null };
  });
  remove.mockImplementation(async (_column, emails: string[]) => {
    allowed = allowed.filter((email) => !emails.includes(email));
    return { error: null };
  });
  createUser.mockImplementation(async ({ email }: { email: string }) => {
    if (!allowed.includes(email)) return { data: {}, error: { message: "not on the list" } };
    made.push(email);
    return { data: { user: { id: `id-${email}` } }, error: null };
  });
  vi.mocked(createSupabaseAdminClient).mockReturnValue({
    from: () => ({ insert, delete: () => ({ in: remove }) }),
    auth: { admin: { createUser } },
  } as never);
});

describe("createDemoAccounts", () => {
  it("makes the accounts while their addresses are allowed, and only then", async () => {
    await expect(createDemoAccounts([robin, hannah])).resolves.toEqual([
      "id-robin@demo.invalid",
      "id-hannah@demo.invalid",
    ]);
    expect(allowed).toEqual([OTHER]);
  });

  it("gives Supabase no reason to send an email", async () => {
    await createDemoAccounts([robin, hannah]);
    for (const [account] of createUser.mock.calls) expect(account.email_confirm).toBe(true);
  });

  it("empties the list also when making an account fails, and waits for the others", async () => {
    createUser.mockResolvedValueOnce({ data: {}, error: { message: "no database" } });
    createUser.mockImplementationOnce(async ({ email }) => {
      await new Promise((resolve) => setTimeout(resolve, 5));
      made.push(email);
      return { data: { user: { id: "id-hannah" } }, error: null };
    });

    await expect(createDemoAccounts([robin, hannah])).rejects.toThrow("no database");
    expect(allowed).toEqual([OTHER]);
    expect(made).toEqual([hannah.email]);
  });

  it("makes no account when the list can’t be written", async () => {
    insert.mockResolvedValue({ error: { message: "no database" } });
    await expect(createDemoAccounts([robin, hannah])).rejects.toThrow("no database");
    expect(createUser).not.toHaveBeenCalled();
  });

  it("doesn’t count as done while an address is still on the list", async () => {
    remove.mockResolvedValue({ error: { message: "no database" } });
    await expect(createDemoAccounts([robin, hannah])).rejects.toThrow("no database");
  });
});

describe("looking for demo accounts", () => {
  const eq = vi.fn();

  // Every step gives the question back, and the last one the answer.
  function answer(result: object) {
    const same = () => question;
    const question = { select: same, eq, in: same, lt: same, order: same, limit: same, returns: async () => result };
    eq.mockReturnValue(question);
    vi.mocked(createSupabaseAdminClient).mockReturnValue({ from: () => question } as never);
  }

  // What these two find is deleted.
  it.each([
    ["by address", () => findDemoAccounts([robin.email])],
    ["by age", () => listOldDemoAccounts(new Date("2027-01-14T12:00:00Z"), 40)],
  ])("never finds a real account %s", async (_how, find) => {
    answer({ data: [{ id: "robin" }], error: null });
    await expect(find()).resolves.toEqual(["robin"]);
    expect(eq).toHaveBeenCalledExactlyOnceWith("is_demo", true);
  });

  it("doesn’t take a missing number for none", async () => {
    vi.mocked(createSupabaseAdminClient).mockReturnValue({
      from: () => ({ select: () => ({ eq: async () => ({ count: null, error: null }) }) }),
    } as never);
    await expect(countDemoAccounts()).rejects.toThrow("no answer");
  });
});
