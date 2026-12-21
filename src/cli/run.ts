import { EXIT, GuardianError, type ExitCode } from '../domain/errors.ts';
import { commandName, parseArguments, type Command } from './arguments.ts';
import { diagnostic, execute, type Outcome } from './operations.ts';

const executable = 'firebase-emulator-guardian';
const generalHelp = [
  'Firebase Emulator Guardian',
  '',
  'Usage: firebase-emulator-guardian <command> [options]',
  '',
  '  backup    Store an explicitly completed export',
  '  list      List published snapshots',
  '  verify    Verify a published snapshot',
  '  restore   Prepare a disposable, verified import copy',
  '  doctor    Diagnose the local configuration and store',
  '  help, -h, --help        Show usage',
  '  version, -v, --version  Print the version',
  '',
  'Use <command> --help for options and examples.',
  '',
].join('\n');

const exampleId = '20261221T150000Z-0123456789abcdef';
const usages: Record<Command, string> = {
  backup: '--config=guardian.json --project=demo-guardian --source=exports/completed --java=25 --confirm-complete-quiescent [--dry-run] [--json]',
  list: '--config=guardian.json [--limit=1000] [--json]',
  verify: '--config=guardian.json --snapshot=' + exampleId + ' [--json]',
  restore: '--config=guardian.json --snapshot=' + exampleId + ' --destination=recovery/trial --confirm-disposable [--dry-run] [--json]',
  doctor: '--config=guardian.json [--json]',
};
const descriptions: Record<Command, string> = {
  backup: 'Confirm that the export is complete and has no writers. Supply the producer Java version.',
  list: 'List published generations in snapshot ID order. The limit bounds the complete listing.',
  verify: 'Compare the published export with its recorded manifest. Use an ID from list.',
  restore: 'Select a new directory below an existing private recovery root. The prepared import copy is at recovery/trial/export in this example.',
  doctor: 'Check local prerequisites and observations without acquiring a store lease.',
};

interface Output {
  stdout: (text: string) => void;
  stderr: (text: string) => void;
}

export function formatDiagnostic(error: GuardianError): string {
  return error.code + ': ' + new GuardianError(error.code).message + '\n';
}

function emit(command: Command, json: boolean, outcome: Outcome, output: Output): ExitCode {
  const exitCode = outcome.diagnostic?.exitCode ?? EXIT.success;
  if (json) {
    output.stdout(JSON.stringify({ schemaVersion: 1, command, exitCode, ...outcome }) + '\n');
  } else {
    if (outcome.result) output.stdout(JSON.stringify(outcome.result, null, 2) + '\n');
    if (outcome.diagnostic) {
      const { code, state, verification } = outcome.diagnostic;
      const error = new GuardianError(code);
      const details = verification && state
        ? `exitCode: ${error.exitCode}\nstate: ${state}\nverification.code: ${verification.code}\nverification.exitCode: ${verification.exitCode}\n`
        : '';
      output.stderr(formatDiagnostic(error) + details);
    }
  }
  return exitCode;
}

export function runCli(
  args: readonly string[],
  packageVersion: () => string,
  output: Output,
  context: { readonly cwd: string; readonly signal?: AbortSignal } = { cwd: process.cwd() },
): ExitCode | Promise<ExitCode> {
  try {
    const invocation = parseArguments(args);
    if (invocation === 'help') output.stdout(generalHelp);
    else if (invocation === 'version') output.stdout(packageVersion() + '\n');
    else if ('help' in invocation) {
      const { help } = invocation;
      const example = usages[help].split(' [')[0];
      output.stdout(`Usage: ${executable} ${help} ${usages[help]}\n\n${descriptions[help]}\n\nExample: ${executable} ${help} ${example}\n`);
    } else {
      return execute(invocation, packageVersion, context).then((outcome) => emit(invocation.command, invocation.json, outcome, output));
    }
    return EXIT.success;
  } catch (error) {
    const failure = error instanceof GuardianError ? error : new GuardianError('INTERNAL_ERROR');
    const command = commandName(args[0]);
    if (command && args.includes('--json')) return emit(command, true, { diagnostic: diagnostic(failure) }, output);
    output.stderr(formatDiagnostic(failure));
    return failure.exitCode;
  }
}
