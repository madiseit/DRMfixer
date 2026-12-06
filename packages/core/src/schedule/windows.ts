import { loadConfig } from '../config';
import type { Deps } from '../deps';
import { randomSuffix } from '../install/common';
import { join } from '../paths';

export const WINDOWS_TASK_NAME = 'DRMfixer\\Repair';

export interface ScheduleInstallOptions {
  exePath: string;
  intervalHours?: number;
  userId?: string;
}

export interface ScheduleStatus {
  installed: boolean;
  status?: string;
  nextRunTime?: string;
  lastRunTime?: string;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildTaskXml(
  deps: Deps,
  opts: ScheduleInstallOptions,
): string {
  const intervalHours = Math.max(1, Math.round(opts.intervalHours ?? 168));
  const startBoundary = deps.now().toISOString().replace(/\.\d{3}Z$/, '');
  const command = escapeXml(opts.exePath);
  const userIdXml = opts.userId ? `\n      <UserId>${escapeXml(opts.userId)}</UserId>` : '';

  return `<?xml version="1.0"?>
<Task version="1.2" xmlns="http://schemas.microsoft.com/windows/2004/02/mit/task">
  <RegistrationInfo>
    <Description>DRMfixer automatic protected-video maintenance</Description>
  </RegistrationInfo>
  <Triggers>
    <LogonTrigger>
      <Enabled>true</Enabled>${userIdXml}
    </LogonTrigger>
    <TimeTrigger>
      <Repetition>
        <Interval>PT${intervalHours}H</Interval>
        <StopAtDurationEnd>false</StopAtDurationEnd>
      </Repetition>
      <StartBoundary>${startBoundary}</StartBoundary>
      <Enabled>true</Enabled>
    </TimeTrigger>
  </Triggers>
  <Principals>
    <Principal id="Author">${userIdXml}
      <LogonType>InteractiveToken</LogonType>
      <RunLevel>LeastPrivilege</RunLevel>
    </Principal>
  </Principals>
  <Settings>
    <MultipleInstancesPolicy>IgnoreNew</MultipleInstancesPolicy>
    <DisallowStartIfOnBatteries>false</DisallowStartIfOnBatteries>
    <StopIfGoingOnBatteries>false</StopIfGoingOnBatteries>
    <AllowHardTerminate>true</AllowHardTerminate>
    <StartWhenAvailable>true</StartWhenAvailable>
    <RunOnlyIfNetworkAvailable>false</RunOnlyIfNetworkAvailable>
    <AllowStartOnDemand>true</AllowStartOnDemand>
    <Enabled>true</Enabled>
    <Hidden>false</Hidden>
    <ExecutionTimeLimit>PT5M</ExecutionTimeLimit>
    <Priority>7</Priority>
  </Settings>
  <Actions Context="Author">
    <Exec>
      <Command>${command}</Command>
      <Arguments>--headless repair --all --quiet</Arguments>
    </Exec>
  </Actions>
</Task>
`;
}

function parseCsvRow(line: string): string[] {
  const fields: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      fields.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  fields.push(current);
  return fields;
}

export function parseSchtasksCsv(stdout: string): ScheduleStatus {
  const lines = stdout
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0) {
    return { installed: false };
  }

  // If header row is present (e.g. "TaskName","Next Run Time","Status"), skip to data row
  const dataLine = lines.length > 1 && lines[0].toLowerCase().includes('taskname') ? lines[1] : lines[0];
  const cols = parseCsvRow(dataLine);
  if (cols.length < 3) {
    return { installed: false };
  }

  return {
    installed: true,
    nextRunTime: cols[1]?.trim() || undefined,
    status: cols[2]?.trim() || undefined,
  };
}

function psQuote(value: string): string {
  return `'${value.replace(/'/g, "''")}'`;
}

async function resolveCurrentWindowsUser(deps: Deps): Promise<string | undefined> {
  const res = await deps.exec('powershell', [
    '-NoProfile',
    '-Command',
    '[System.Security.Principal.WindowsIdentity]::GetCurrent().Name',
  ]);
  if (res.code === 0) {
    const trimmed = res.stdout.trim();
    if (trimmed.length > 0) return trimmed;
  }
  return deps.env.get('USERNAME');
}

export async function installScheduleWindows(
  deps: Deps,
  opts: ScheduleInstallOptions,
): Promise<void> {
  const cfg = await loadConfig(deps);
  const intervalHours = opts.intervalHours ?? cfg.settings.intervalHours ?? 168;
  const userId = opts.userId ?? (await resolveCurrentWindowsUser(deps));
  const xml = buildTaskXml(deps, { exePath: opts.exePath, intervalHours, userId });

  const dir = join(deps.env.appDataDir, 'DRMfixer');
  const tmpXml = join(dir, `schedule-repair-${randomSuffix()}.xml`);

  await deps.fs.mkdir(dir);
  try {
    await deps.fs.writeFile(tmpXml, xml);
    const psCmd = `[Console]::OutputEncoding = [System.Text.Encoding]::UTF8; schtasks /Create /TN ${psQuote(WINDOWS_TASK_NAME)} /XML ${psQuote(tmpXml)} /F`;
    const res = await deps.exec('powershell', ['-NoProfile', '-Command', psCmd]);
    if (res.code !== 0) {
      throw new Error(res.stderr || res.stdout || `schtasks /Create exited with code ${res.code}`);
    }
  } finally {
    try {
      await deps.fs.remove(tmpXml);
    } catch {
      // ignore cleanup error
    }
  }
}

export async function removeScheduleWindows(deps: Deps): Promise<void> {
  const psCmd = `[Console]::OutputEncoding = [System.Text.Encoding]::UTF8; schtasks /Delete /TN ${psQuote(WINDOWS_TASK_NAME)} /F`;
  const res = await deps.exec('powershell', ['-NoProfile', '-Command', psCmd]);
  if (res.code !== 0) {
    const combined = `${res.stdout}\n${res.stderr}`.toLowerCase();
    if (
      combined.includes('cannot find') ||
      combined.includes('does not exist') ||
      combined.includes('не удается найти')
    ) {
      return;
    }
    throw new Error(res.stderr || res.stdout || `schtasks /Delete exited with code ${res.code}`);
  }
}

export async function statusScheduleWindows(deps: Deps): Promise<ScheduleStatus> {
  const psCmd = `[Console]::OutputEncoding = [System.Text.Encoding]::UTF8; schtasks /Query /TN ${psQuote(WINDOWS_TASK_NAME)} /FO CSV /NH`;
  const res = await deps.exec('powershell', ['-NoProfile', '-Command', psCmd]);
  if (res.code !== 0) {
    return { installed: false };
  }
  return parseSchtasksCsv(res.stdout);
}
