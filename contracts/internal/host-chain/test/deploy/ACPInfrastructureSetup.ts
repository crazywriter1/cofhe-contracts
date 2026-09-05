import { expect } from "chai";
import hre from "hardhat";

import { ACPInfrastructureSetup } from "../../deploy/deploy";

const { ethers, upgrades } = hre;

describe("ACP infrastructure deployment", function () {
  beforeEach(async function () {
    [this.admin, this.outsider] = await ethers.getSigners();

    const aclFactory = await ethers.getContractFactory("ACL");
    this.acl = await upgrades.deployProxy(
      aclFactory,
      [this.admin.address, 0],
      { kind: "uups", initializer: "initialize" },
    );
    await this.acl.waitForDeployment();
  });

  it("deploys and registers an initialized ACPShareRegistry", async function () {
    await ACPInfrastructureSetup(this.acl, this.admin, 0);

    const registryAddress = await this.acl.shareRegistry();
    const revokerAddress = await this.acl.defaultRevokerContract();
    expect(registryAddress).not.to.equal(ethers.ZeroAddress);
    expect(revokerAddress).not.to.equal(ethers.ZeroAddress);

    const registry = await ethers.getContractAt(
      "ACPShareRegistry",
      registryAddress,
    );
    expect(
      await registry.hasRole(await registry.DEFAULT_ADMIN_ROLE(), this.admin.address),
    ).to.equal(true);
    expect(
      await registry.hasRole(await registry.UPGRADER_ROLE(), this.admin.address),
    ).to.equal(true);
  });

  it("propagates ACL authorization failures instead of reporting success", async function () {
    let failure: unknown;

    try {
      await ACPInfrastructureSetup(this.acl, this.outsider, 0);
    } catch (error) {
      failure = error;
    }

    expect(failure).to.be.instanceOf(Error);
    expect(await this.acl.defaultRevokerContract()).to.equal(ethers.ZeroAddress);
    expect(await this.acl.shareRegistry()).to.equal(ethers.ZeroAddress);
  });
});
