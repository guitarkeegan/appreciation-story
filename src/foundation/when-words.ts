/** When a result was made, in the reader's own time and in UTC. */
export function whenWords(seconds: number): { local: string; utc: string } {
  const date = new Date(seconds * 1000);
  return {
    local: date.toLocaleString(undefined, { dateStyle: "full", timeStyle: "short" }),
    utc: `${date.toISOString().slice(0, 16).replace("T", " ")} UTC`,
  };
}
