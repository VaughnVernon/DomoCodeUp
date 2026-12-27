/** What is left of a type once it has been stored: its data, without its functions. */
export type DataOf<T> = T extends (...args: never[]) => unknown
  ? never
  : T extends readonly (infer ITEM)[]
    ? readonly DataOf<ITEM>[]
    : T extends object
      ? { [KEY in keyof T as T[KEY] extends (...args: never[]) => unknown ? never : KEY]: DataOf<T[KEY]> }
      : T
