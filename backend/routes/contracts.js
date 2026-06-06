const express = require('express');
const router = express.Router();
const Contract = require('../models/Contract');
const ChangeRecord = require('../models/ChangeRecord');

// 获取合同列表（支持筛选排序）
router.get('/', async (req, res) => {
  try {
    const { type, status, approvalStatus, minAmount, maxAmount, expiryStart, expiryEnd, sortBy, order, keyword } = req.query;
    const filter = {};

    if (type) filter.type = type;
    if (status) filter.status = status;
    if (approvalStatus) filter.approvalStatus = approvalStatus;
    if (minAmount || maxAmount) {
      filter.amount = {};
      if (minAmount) filter.amount.$gte = Number(minAmount);
      if (maxAmount) filter.amount.$lte = Number(maxAmount);
    }
    if (expiryStart || expiryEnd) {
      filter.expiryDate = {};
      if (expiryStart) filter.expiryDate.$gte = new Date(expiryStart);
      if (expiryEnd) filter.expiryDate.$lte = new Date(expiryEnd);
    }
    if (keyword) {
      filter.$or = [
        { name: { $regex: keyword, $options: 'i' } },
        { contractNo: { $regex: keyword, $options: 'i' } },
        { 'partyA.name': { $regex: keyword, $options: 'i' } },
        { 'partyB.name': { $regex: keyword, $options: 'i' } }
      ];
    }

    const sort = {};
    if (sortBy) sort[sortBy] = order === 'desc' ? -1 : 1;
    else sort.createdAt = -1;

    const contracts = await Contract.find(filter).sort(sort);
    res.json({ success: true, data: contracts });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// 获取单个合同
router.get('/:id', async (req, res) => {
  try {
    const contract = await Contract.findById(req.params.id);
    if (!contract) return res.status(404).json({ success: false, message: '合同不存在' });
    res.json({ success: true, data: contract });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// 创建合同
router.post('/', async (req, res) => {
  try {
    const contract = new Contract(req.body);
    await contract.save();
    res.status(201).json({ success: true, data: contract });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
});

// 更新合同
router.put('/:id', async (req, res) => {
  try {
    const contract = await Contract.findById(req.params.id);
    if (!contract) return res.status(404).json({ success: false, message: '合同不存在' });
    
    if (contract.approvalStatus === '审批中' || contract.approvalStatus === '已审批') {
      return res.status(400).json({ success: false, message: '审批中或已审批的合同不允许编辑' });
    }
    
    const updated = await Contract.findByIdAndUpdate(req.params.id, req.body, { new: true });
    res.json({ success: true, data: updated });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
});

// 提交审批
router.post('/:id/submit-approval', async (req, res) => {
  try {
    const { submitter } = req.body;
    const contract = await Contract.findById(req.params.id);
    if (!contract) return res.status(404).json({ success: false, message: '合同不存在' });
    
    if (contract.approvalStatus !== '草稿' && contract.approvalStatus !== '已驳回') {
      return res.status(400).json({ success: false, message: '当前状态不允许提交审批' });
    }
    
    contract.approvalStatus = '审批中';
    contract.rejectReason = undefined;
    contract.approvalHistory.push({
      action: '提交审批',
      approver: submitter || '提交人',
      comment: req.body.comment,
      timestamp: new Date()
    });
    
    await contract.save();
    res.json({ success: true, data: contract });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
});

// 审批通过
router.post('/:id/approve', async (req, res) => {
  try {
    const { approver, comment } = req.body;
    const contract = await Contract.findById(req.params.id);
    if (!contract) return res.status(404).json({ success: false, message: '合同不存在' });
    
    if (contract.approvalStatus !== '审批中') {
      return res.status(400).json({ success: false, message: '只有审批中的合同才能审批通过' });
    }
    
    contract.approvalStatus = '已审批';
    contract.approvalHistory.push({
      action: '审批通过',
      approver: approver || '审批人',
      comment,
      timestamp: new Date()
    });
    
    await contract.save();
    res.json({ success: true, data: contract });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
});

// 审批驳回
router.post('/:id/reject', async (req, res) => {
  try {
    const { approver, reason, comment } = req.body;
    const contract = await Contract.findById(req.params.id);
    if (!contract) return res.status(404).json({ success: false, message: '合同不存在' });
    
    if (contract.approvalStatus !== '审批中') {
      return res.status(400).json({ success: false, message: '只有审批中的合同才能审批驳回' });
    }
    
    contract.approvalStatus = '已驳回';
    contract.rejectReason = reason;
    contract.approvalHistory.push({
      action: '审批驳回',
      approver: approver || '审批人',
      comment: comment || reason,
      timestamp: new Date()
    });
    
    await contract.save();
    res.json({ success: true, data: contract });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
});

// 删除合同
router.delete('/:id', async (req, res) => {
  try {
    await Contract.findByIdAndDelete(req.params.id);
    await require('../models/PaymentPlan').deleteMany({ contractId: req.params.id });
    await ChangeRecord.deleteMany({ contractId: req.params.id });
    res.json({ success: true, message: '合同已删除' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// 批量导入
router.post('/import', async (req, res) => {
  try {
    const { contracts } = req.body;
    const result = await Contract.insertMany(contracts, { ordered: false });
    res.json({ success: true, data: result });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
});

module.exports = router;
