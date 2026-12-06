import type { Deps } from '../deps';
import { installScheduleLinux, removeScheduleLinux, statusScheduleLinux } from './linux';
import { installScheduleMacos, removeScheduleMacos, statusScheduleMacos } from './macos';
import {
  installScheduleWindows,
  removeScheduleWindows,
  statusScheduleWindows,
  type ScheduleInstallOptions,
  type ScheduleStatus,
} from './windows';

export {
  buildTaskXml,
  parseSchtasksCsv,
  WINDOWS_TASK_NAME,
  type ScheduleInstallOptions,
  type ScheduleStatus,
} from './windows';

export const schedule = {
  async install(deps: Deps, opts: ScheduleInstallOptions): Promise<void> {
    switch (deps.env.platform) {
      case 'windows':
        return installScheduleWindows(deps, opts);
      case 'macos':
        return installScheduleMacos(deps, opts);
      case 'linux':
        return installScheduleLinux(deps, opts);
    }
  },
  async remove(deps: Deps): Promise<void> {
    switch (deps.env.platform) {
      case 'windows':
        return removeScheduleWindows(deps);
      case 'macos':
        return removeScheduleMacos(deps);
      case 'linux':
        return removeScheduleLinux(deps);
    }
  },
  async status(deps: Deps): Promise<ScheduleStatus> {
    switch (deps.env.platform) {
      case 'windows':
        return statusScheduleWindows(deps);
      case 'macos':
        return statusScheduleMacos(deps);
      case 'linux':
        return statusScheduleLinux(deps);
    }
  },
};
