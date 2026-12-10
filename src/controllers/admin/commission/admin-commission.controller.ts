import { adminCommissionService } from "../../../services/admin/commission/admin-commission.service.js";
import { commissionService } from "../../../services/commission/commission.service.js";

export class AdminCommissionController {
  async getCommissions() {
    return adminCommissionService.getCommissions();
  }

  async approveCommission(id: string) {
    if (!/^[1-9]\d*$/.test(id)) {
      throw new Error("INVALID_COMMISSION_ID");
    }
    return commissionService.approveCommission(BigInt(id));
  }

  async payCommission(id: string) {
    if (!/^[1-9]\\d*$/.test(id)) {
      throw new Error("INVALID_COMMISSION_ID");
    }
    return commissionService.payCommission(BigInt(id));
  }

  async getCommissionById(id: string) {
    if (!/^[1-9]\d*$/.test(id)) {
      throw new Error("INVALID_COMMISSION_ID");
    }
    const commission = await commissionService.getCommissionById(BigInt(id));
    if (!commission) throw new Error("COMMISSION_NOT_FOUND");
    return commission;
  }
}

export const adminCommissionController =
  new AdminCommissionController();