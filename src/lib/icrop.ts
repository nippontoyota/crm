import data from "./icrop-options.json";

type Options = Record<string, string>;
type Groups = Record<string, { label: string; choices: Options }>;
export const makers: Groups = data.makers;
export const sources: Groups = data.sources;
export const categories: Options = data.categories;
export const methods: Options = data.methods;
export const nextMethods: Options = data.nextMethods;
export function labels(groups: Groups): Options {
  return Object.fromEntries(Object.entries(groups).map(([code, group]) => [code, group.label]));
}
