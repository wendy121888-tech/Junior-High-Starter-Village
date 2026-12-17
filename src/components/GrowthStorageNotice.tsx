import type { useGrowthStore } from '../hooks/useGrowthStore'

const messages: Record<string, string> = {
  invalid: '資料未通過驗證，已停止寫入。請核對資料與裝置日期、時間。',
  quota: '裝置儲存空間不足。', security: '無法存取裝置儲存。', unavailable: '無法存取裝置儲存。',
  conflict: '資料衝突，已停止寫入。請核對其他分頁的紀錄與裝置日期、時間。', changed: '舊資料已變更，請重新確認預覽。',
  unverified: '保存結果尚未確認，請重新核對。', 'unknown-version': '此版本尚不支援裝置中的資料格式。',
  cleared: '裝置資料已被清除，已停止寫入。', credits: '行動記錄的計分設定不一致，請先確認。',
}

export function GrowthStorageNotice({ state, controller, editing, eventDraft, onDiscard }:
  ReturnType<typeof useGrowthStore> & { editing?: boolean; eventDraft?: boolean; onDiscard?: () => void }) {
  const { reason, status, pending, preview } = state
  const button = 'rounded-xl bg-[var(--color-primary)] px-3 py-2 text-white'
  return <section id="storage-notice" tabIndex={-1} className="mb-4 rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-warm-soft)] p-4 text-sm">
    <p className="mb-1 font-semibold">校園學習模式 · 手帳只保存在目前瀏覽器及網站來源，不跨裝置同步。清除網站資料會移除紀錄。</p>
    <p role={reason ? 'alert' : 'status'}>
      {reason && status !== 'conflict' && pending && !state.verifyRaw && '儲存失敗。'}
      {reason ? messages[reason] ?? '原始資料需要確認，已停止寫入。' :
      status === 'ready' ? editing ? '行程編輯中 · 草稿僅留在此分頁' : state.confirmed ? '已儲存' : '尚無紀錄' :
      status === 'initializing' ? '正在讀取資料…' : status === 'migration-preview' ? '舊資料移轉預覽' : ''}
      {pending && ' 有待保存資料，請勿關閉分頁。'}</p>
    {eventDraft && <a className="block py-2 font-bold underline" href="#pending-event">檢視待保存行程（唯讀）</a>}
    {status === 'migration-preview' && preview && <>
      <p>共 {preview.sourceCount} 筆，依日期匯入 {preview.importedCount} 筆，封存 {preview.archivedCount} 筆。原始資料會保留。</p>
      <button className={button} onClick={controller.confirm}>確認移轉</button>
    </>}
    {['pending-save','storage-unavailable','recovery-required','conflict'].includes(status) &&
      <div className="mt-2 flex flex-wrap gap-3">
        {status !== 'conflict' && <button className={button} onClick={controller.retry}>
          {state.verifyRaw ? '重新核對' : pending ? '重試保存' : '重新讀取'}</button>}
        {pending && <button onClick={() => {
          if (!window.confirm('確定捨棄待保存的修改並重新讀取裝置資料？已寫入的紀錄不會撤銷。')) return
          onDiscard?.()
          controller.discard(true)
        }}>
          {eventDraft ? '捨棄待保存版本，返回草稿' : '捨棄未保存修改'}</button>}
      </div>}
  </section>
}
