/** One of the lists in `public/`. Only fetched once someone needs it, and only once. */
export function onDemand<Raw, Ready>(file: string, prepare: (raw: Raw) => Ready): () => Promise<Ready> {
  let ready: Promise<Ready> | undefined;
  return () =>
    (ready ??= fetch(`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/${file}`)
      .then((response) => {
        if (!response.ok) throw new Error(`${file} answered ${response.status}`);
        return response.json() as Promise<Raw>;
      })
      .then(prepare)
      .catch((error) => {
        // Tries again next time.
        ready = undefined;
        throw error;
      }));
}
