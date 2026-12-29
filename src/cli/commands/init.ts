/**
 * `ista init [template]`: make the directory `ista` runs in a package (proposal 18) by writing the
 * files of one of the toolchain's templates of one, a folder of `templates/init/`, each at its
 * place there: its manifest, `package.ista`, a first program the manifest declares, so `ista run`
 * works at once, and whatever else the folder holds. A template is added, changed or removed in
 * that folder alone, with a line saying what it is for in `<template>.txt` beside its folder: the
 * command spells one template's name, `ista`, the default, and one file's, an npm manifest's.
 *
 * - Named no template, it asks which, of a person at a terminal alone, each shown with its line:
 *   a script, a pipe or a test gets the default, as it has no one to answer, and names another to
 *   have it.
 * - The templates are read when a command needs them, never as the command is defined: every
 *   `ista` command defines this one.
 * - A file's text is written as it is, apart from the names in braces it holds
 *   (`templateValues`): the package's name, its Git remote `origin`'s when it has one, else a
 *   placeholder under `example.com`, so the manifest checks clean until it is edited; the running
 *   toolchain's caret range; and its major version, for an npm manifest depending on it.
 * - Nothing is written where any of the template's files is there already: a starter half written
 *   around one's own files is a package nobody asked for.
 * - A template bringing an npm manifest names what it runs on there, so its dependencies are
 *   installed once it is written (`npm install`), unless `--no-install` leaves that to the user.
 * - Inside another package it still writes one, as asked, and warns that the folder leaves that
 *   package: a folder holding its own manifest is a package of its own (project/package-root.ts).
 *
 * Exit codes: 0 when the package is written; 2 when there is no such template, a file of it is
 * there already, a file can't be written, or the install fails.
 */

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { platform } from 'node:process';
import { createInterface, type Interface } from 'node:readline/promises';
import { unreachable } from '../../foundation/structures/unreachable.ts';
import { packageNameOf } from '../../packages/manifest.ts';
import { packageNameOfRemote } from '../../packages/remote-urls.ts';
import { diskFiles } from '../../project/files/disk-files.ts';
import { packageRootOf } from '../../project/package-root.ts';
import { toolchainFile } from '../../project/toolchain/toolchain-files.ts';
import { toolchainVersion } from '../../project/toolchain/toolchain-version.ts';
import {
  type CliEnvironment,
  type CommandDefinition,
  type ExitCode,
  exitCodes,
} from '../command.ts';

interface InitOptions {
  /** False under `--no-install`. */
  readonly install: boolean;
}

const defaultTemplate = 'ista';

export const defineInitCommand: CommandDefinition = (cli, { environment, exitWith }) => {
  cli
    .command('init')
    .description('make this directory a package by writing the files of a starter template')
    .argument(
      '[template]',
      `the starter to write (default: asked at a terminal, else ${defaultTemplate})`,
    )
    .option('--no-install', "leave installing the template's npm dependencies to you")
    .addHelpText('after', () => `\nStarters:\n${described(templates()).join('\n')}`)
    .action(async (template: string | undefined, options: InitOptions) => {
      exitWith(init(template ?? (await chosenTemplate(environment)), options, environment));
    });
};

/** The template a person at the terminal picks, by its name or its number; the default with no one there. */
async function chosenTemplate({ stdio: { input, output } }: CliEnvironment): Promise<string> {
  if (!('isTTY' in input && input.isTTY === true)) {
    return defaultTemplate;
  }
  const asking = createInterface({ input, output });
  try {
    return await answered(asking, templates());
  } finally {
    asking.close();
  }
}

/** The one of `names` answered to `asking`, asked again until the answer is one. */
async function answered(asking: Interface, names: readonly string[]): Promise<string> {
  const choices = described(names.map((name, index) => `${index + 1}. ${name}`)).join('\n');
  const answer = (
    await asking.question(`Which starter?\n${choices}\n[${defaultTemplate}] `)
  ).trim();
  const picked = answer === '' ? defaultTemplate : (names[Number(answer) - 1] ?? answer);
  return names.includes(picked) ? picked : answered(asking, names);
}

function init(template: string, { install }: InitOptions, environment: CliEnvironment): ExitCode {
  const { cwd } = environment;
  if (!templates().includes(template)) {
    environment.writeError(
      `ista: no template '${template}'; there is ${either.format(templates())}.\n`,
    );
    return exitCodes.couldNotRun;
  }
  const folder = join(templatesRoot, template);
  const files = filesIn(folder);
  const there = files.filter((file) => existsSync(join(cwd, file)));
  if (there.length > 0) {
    environment.writeError(
      `ista: ${listed.format(there)} ${there.length === 1 ? 'is' : 'are'} here already; nothing is written.\n`,
    );
    return exitCodes.couldNotRun;
  }
  const enclosing = packageRootOf(cwd, diskFiles);
  try {
    const values = templateValues(cwd);
    for (const file of files) {
      mkdirSync(dirname(join(cwd, file)), { recursive: true });
      writeFileSync(join(cwd, file), filled(readFileSync(join(folder, file), 'utf8'), values), {
        flag: 'wx',
      });
    }
  } catch (error) {
    environment.writeError(`ista: can't write the package in ${cwd}: ${String(error)}\n`);
    return exitCodes.couldNotRun;
  }
  if (enclosing !== resolve(cwd)) {
    environment.writeError(
      `ista: warning: this folder lay in the package at ${enclosing}; it is a package of its own now, so that package leaves it out.\n`,
    );
  }
  environment.write(`Wrote ${listed.format(files)}.\n`);
  return install && files.includes(npmManifest) ? installed(environment) : exitCodes.clean;
}

const listed = new Intl.ListFormat('en', { type: 'conjunction' });
const either = new Intl.ListFormat('en', { type: 'disjunction' });

/** The folder of the templates `ista init` writes, each a folder of it, shipped with the toolchain. */
const templatesRoot = toolchainFile('templates/init');

/** The file by which a template says it runs on npm packages. */
const npmManifest = 'package.json';

/** The templates there are, by name. */
export function templates(): readonly string[] {
  return readdirSync(templatesRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
}

/**
 * A line for each template, in `templates()`'s order: `labels`' one for it, its name without any,
 * then what its line beside its folder says it is for.
 */
function described(labels: readonly string[]): readonly string[] {
  const width = Math.max(...labels.map((label) => label.length));
  return templates().map((name, index) => {
    const purpose = readFileSync(join(templatesRoot, `${name}.txt`), 'utf8').trim();
    return `  ${(labels[index] ?? name).padEnd(width)}  ${purpose}`;
  });
}

/** The files under `folder`, each by its path in it. */
export function filesIn(folder: string): readonly string[] {
  return readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(folder, join(entry.parentPath, entry.name)))
    .sort();
}

/** Installs the npm dependencies of the package just written, npm's own output shown as it runs. */
function installed({ cwd, write, writeError }: CliEnvironment): ExitCode {
  write('Installing its dependencies: npm install\n');
  try {
    execFileSync('npm', ['install'], { cwd, stdio: 'inherit', shell: platform === 'win32' });
    return exitCodes.clean;
  } catch (error) {
    writeError(`ista: npm install failed, so run it yourself: ${String(error)}\n`);
    return exitCodes.couldNotRun;
  }
}

/** What a template's file may name in braces, as `{{name}}`, for the package at `directory`. */
function templateValues(directory: string): Readonly<Record<string, string>> {
  const [major, minor] = toolchainVersion().split('.');
  return {
    name: packageNameOf(nameOf(directory)) ?? unreachable('A starter name is a package name.'),
    ista: `^${major}.${minor}`,
    major: major ?? unreachable('A version has a major part.'),
  };
}

const named = /\{\{(?<name>\w+)\}\}/gu;

/** `text` with each name in braces replaced by its value, which `values` holds. */
function filled(text: string, values: Readonly<Record<string, string>>): string {
  return text.replaceAll(
    named,
    (written, name: string) => values[name] ?? unreachable(`No template value is ${written}.`),
  );
}

/** The package's name: its Git remote's, else a placeholder from the directory's name. */
function nameOf(directory: string): string {
  return packageNameOfRemote(originOf(directory) ?? '') ?? placeholderName(directory);
}

/** The URL of the Git remote `origin` of `directory`'s repository; undefined without one. */
function originOf(directory: string): string | undefined {
  try {
    return execFileSync('git', ['remote', 'get-url', 'origin'], {
      cwd: directory,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return undefined;
  }
}

/** A run of characters no name segment holds, and dashes leading a segment. */
const unnamed = /[^A-Za-z0-9_-]+/gu;
const leadingDashes = /^-+/u;

/** `example.com/your-name/<directory>`, the directory's name made a path segment. */
function placeholderName(directory: string): string {
  const segment = basename(directory).replaceAll(unnamed, '-').replace(leadingDashes, '');
  return `example.com/your-name/${segment === '' ? 'package' : segment}`;
}
