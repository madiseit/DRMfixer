import { describe, expect, it } from 'vitest';
import en from './en.json';
import {
  resolveLocale,
  SUPPORTED_LANGS,
  TRANSLATIONS,
  type Lang,
} from './useT';

type TranslationTree = string | { [key: string]: TranslationTree };

function flatten(
  tree: TranslationTree,
  prefix = '',
  result: Record<string, string> = {},
): Record<string, string> {
  for (const [key, value] of Object.entries(tree)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === 'string') {
      result[path] = value;
    } else {
      flatten(value, path, result);
    }
  }
  return result;
}

const englishKeys = Object.keys(flatten(en as TranslationTree)).sort();
const englishDictionary = flatten(en as TranslationTree);

describe('i18n dictionaries', () => {
  it.each([
    ['pt-BR', 'pt-BR'],
    ['pt', 'en'],
    ['zh-HK', 'zh-CN'],
    ['ru-RU', 'ru'],
    ['uk-UA', 'uk'],
  ])('resolves %s to %s', (input, expected) => {
    expect(resolveLocale(input)).toBe(expected);
  });

  it.each(SUPPORTED_LANGS)('has the same keys and placeholders for %s', (lang) => {
    const dictionary = flatten(TRANSLATIONS[lang] as TranslationTree);
    expect(Object.keys(dictionary).sort()).toEqual(englishKeys);

    for (const key of englishKeys) {
      const placeholders = (value: string) =>
        [...value.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();
      expect(placeholders(dictionary[key])).toEqual(placeholders(englishDictionary[key]));
      expect(dictionary[key].trim()).not.toBe('');
    }
  });

  it.each(SUPPORTED_LANGS)('defines all plural categories for %s', (lang: Lang) => {
    const dictionary = flatten(TRANSLATIONS[lang] as TranslationTree);
    const requiredCategories = new Intl.PluralRules(lang).resolvedOptions().pluralCategories;
    const actualCategories = Object.keys(dictionary)
      .filter((key) => key.startsWith('count.browsers.'))
      .map((key) => key.slice('count.browsers.'.length))
      .sort();
    for (const category of requiredCategories) {
      expect(actualCategories).toContain(category);
    }
  });
});
