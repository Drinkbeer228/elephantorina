import { resolveAliases, type AliasFile } from '../content-model/aliases';
import file from '../../content/id-aliases.json';

/** Карта совместимости id, свёрнутая и готовая к применению. Попадает в бандл статически: применять её нужно синхронно при чтении прогресса. */
export const ALIASES = resolveAliases(file as AliasFile);
