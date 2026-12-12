import { getVersion } from "../version.js";

import { BaseService } from "./BaseService.js";
import { serviceContainer } from "./ServiceContainer.js";
import { UpdateServiceState, UpdateStatus } from "./types.js";

/**
 * Holds the CLI version shown in the status bar. Aivenue is installed by
 * hand from release files, so there is no update check.
 */
export class UpdateService extends BaseService<UpdateServiceState> {
  constructor() {
    const currentVersion = getVersion();
    super("update", {
      status: UpdateStatus.IDLE,
      message: `Aivenue CLI v${currentVersion}`,
      error: null,
      currentVersion,
    });
  }

  async doInitialize() {
    return this.currentState;
  }

  setState(newState: Partial<UpdateServiceState>): void {
    super.setState(newState);
    serviceContainer.set("update", this.currentState);
  }
}
