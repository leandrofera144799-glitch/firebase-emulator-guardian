import { EXIT, GuardianError, type ExitCode } from '../domain/errors.ts';
import { parseArguments } from './arguments.ts';

const HELP = [
  'Firebase Emulator Guardian',
  '',
  'Usage: firebase-emulator-guardian [--help | --version]',
  '',
  '  help, -h, --help        Show usage',
  '  version, -v, --version  Print the version',
  '',
  'G2-B includes CLI help and version. Snapshot operations are planned for later stages.',
  '',
].join('\n');

interface Output {
  stdout: (text: string) => void;
  stderr: (text: string) => void;
}

export function formatDiagnostic(error: GuardianError): string {
  return error.code + ': ' + error.message + '\n';
}

export function runCli(args: readonly string[], packageVersion: () => string, output: Output): ExitCode {
  try {
    const command = parseArguments(args);
    output.stdout(command === 'help' ? HELP : packageVersion() + '\n');
    return EXIT.success;
  } catch (error) {
    const diagnostic = error instanceof GuardianError ? error : new GuardianError('INTERNAL_ERROR');
    output.stderr(formatDiagnostic(diagnostic));
    return diagnostic.exitCode;
  }
}
