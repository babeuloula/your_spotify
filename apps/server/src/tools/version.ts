import packageJson from "../../package.json";

export class Version {
  private constructor(private readonly parts: number[]) {}

  static from(version: string) {
    // Accepts tags like "v1.21.0" and pre-releases like "1.21.0-rc.1"
    const [core = ""] = version.replace(/^v/, "").split("-");
    return new Version(core.split(".").map((entry) => Number(entry)));
  }

  static thisOne() {
    return Version.from(packageJson.version as string);
  }

  toString() {
    return this.parts.join(".");
  }

  isNewerThan(version: Version) {
    for (let i = 0; i < this.parts.length; i += 1) {
      const currentPart = this.parts[i]!;
      const currentVersionPart = version.parts[i];

      if (!currentVersionPart) {
        return false;
      }
      if (currentPart && !currentVersionPart) {
        return true;
      }
      if (currentPart > currentVersionPart) {
        return true;
      }
    }
    return false;
  }
}
