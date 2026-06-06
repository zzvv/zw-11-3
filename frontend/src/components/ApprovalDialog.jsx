import { useState } from 'react'
import { X } from 'lucide-react'
import { useContracts } from '../context/ContractContext'

export default function ApprovalDialog({ contract, action, onClose }) {
  const { submitApproval, approveContract, rejectContract } = useContracts()
  const [form, setForm] = useState({
    approver: '',
    comment: '',
    reason: ''
  })

  const titles = {
    submit: '提交审批',
    approve: '审批通过',
    reject: '审批驳回'
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    try {
      if (action === 'submit') {
        await submitApproval(contract._id, { submitter: form.approver, comment: form.comment })
      } else if (action === 'approve') {
        await approveContract(contract._id, { approver: form.approver, comment: form.comment })
      } else if (action === 'reject') {
        await rejectContract(contract._id, { approver: form.approver, reason: form.reason, comment: form.comment })
      }
      onClose(true)
    } catch (err) {
      alert(err.response?.data?.message || '操作失败')
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-lg">
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
          <h2 className="text-lg font-bold">{titles[action]}</h2>
          <button onClick={() => onClose(false)} className="text-gray-400 hover:text-gray-600">
            <X size={20} />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="form-label">
              {action === 'submit' ? '提交人 *' : '审批人 *'}
            </label>
            <input
              required
              className="form-input"
              value={form.approver}
              onChange={e => setForm({ ...form, approver: e.target.value })}
              placeholder={action === 'submit' ? '请输入提交人姓名' : '请输入审批人姓名'}
            />
          </div>

          {action === 'reject' && (
            <div>
              <label className="form-label">驳回原因 *</label>
              <textarea
                required
                rows={3}
                className="form-input"
                value={form.reason}
                onChange={e => setForm({ ...form, reason: e.target.value })}
                placeholder="请输入驳回原因"
              />
            </div>
          )}

          <div>
            <label className="form-label">意见</label>
            <textarea
              rows={3}
              className="form-input"
              value={form.comment}
              onChange={e => setForm({ ...form, comment: e.target.value })}
              placeholder="请输入审批意见（可选）"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2 border-t border-gray-100">
            <button type="button" onClick={() => onClose(false)} className="btn-secondary">取消</button>
            <button type="submit" className={action === 'reject' ? 'btn-danger' : 'btn-primary'}>
              {titles[action]}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
