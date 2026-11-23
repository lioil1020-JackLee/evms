import { useCallback, useEffect, useState } from 'react';
import {
  Alert, Box, Button, Checkbox, Chip, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel,
  LinearProgress, MenuItem, Paper, Stack, Tab, Table, TableBody, TableCell, TableContainer, TableHead,
  TableRow, Tabs, TextField, Typography, useMediaQuery, useTheme,
} from '@mui/material';
import RefreshIcon from '@mui/icons-material/Refresh';
import { formatToTaiwanTime } from '../../public_functions/FormatToTaiwanTime';

const endpoint = '/administration/modbusReconciliation';
const money = new Intl.NumberFormat('zh-TW', { maximumFractionDigits: 4 });
const auditDate = new Intl.DateTimeFormat('zh-TW', { timeZone: 'Asia/Taipei', dateStyle: 'short', timeStyle: 'medium' });
const reasons: Record<string, string> = {
  missing_log: '找不到交易日誌', unreadable_log: '無法讀取交易日誌', incomplete_log: '日誌截斷',
  missing_stop_evidence: '缺少停充紀錄', identity_mismatch: '日誌與交易身分不符',
  ambiguous_transaction: '交易編號重複', missing_account: '交易缺少會員帳號',
  inconsistent_meter_or_fee: '電量或費用不一致', inconsistent_sample_time: '採樣時間不一致',
  missing_recorded_tariff: '缺少原時段費率', unsupported_mode: '計費模式需要確認',
  invalid_log: '日誌格式異常', invalid_log_path: '日誌位置異常',
  unexpected_record_after_stop: '停充後仍有採樣', settlement_conflict: '結算與資料庫紀錄有衝突',
};

type Key = { charger_id: string; transaction_id: number };
type Review = Key & { reason: string; marked_at: number | null };
type Decision = 'debit' | 'record_only';
type Audit = Key & {
  resolved_at: number; operator: string; decision: Decision; debited_amount: number;
  energy: number; fee: number; note: string;
};
type Sample = { time: number | null; meter: number | null; energy: number | null; fee: number | null;
  tou_price: number | null; is_stop: boolean };
type Detail = {
  review: Review;
  transaction: { account: string | null; start_time: number; stop_time: number | null; mode: string } | null;
  evidence: { status: 'available' | 'missing' | 'unreadable'; header_matches: boolean; meter_start: number | null;
    sample_count: number; invalid_lines: number; samples: Sample[];
    snapshot: { account: string; energy: number; fee: number; stop_time: number } | null };
  resolution: Audit | null;
  can_resolve: boolean;
  permitted: boolean;
};

function number(value: number | null) {
  return value === null ? '—' : money.format(value);
}

function reasonLabel(reason: string) {
  return reasons[reason] ?? reason;
}

function detailUrl(item: Key, action = '') {
  return `${endpoint}/${item.transaction_id}${action}?${new URLSearchParams({ charger_id: item.charger_id })}`;
}

async function request<T>(url: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(url, { ...init, headers: {
    Authorization: `Bearer ${localStorage.getItem('token')}`, 'Content-Type': 'application/json',
  } });
  if (response.status === 401) {
    localStorage.removeItem('token');
    window.location.reload();
  }
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(typeof body?.detail === 'string' ? body.detail : '無法完成操作，請確認資料後重試。');
  }
  return body as T;
}

function ReviewDetail({ item, close, onResolved }: { item: Key; close: () => void; onResolved: () => void }) {
  const fullScreen = useMediaQuery(useTheme().breakpoints.down('sm'));
  const [detail, setDetail] = useState<Detail | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [decision, setDecision] = useState<Decision | ''>('');
  const [energy, setEnergy] = useState('');
  const [fee, setFee] = useState('');
  const [stopTime, setStopTime] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const [confirmed, setConfirmed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    request<Detail>(detailUrl(item), { signal: controller.signal }).then(setDetail).catch(error => {
      if (!controller.signal.aborted) setError(error.message);
    });
    return () => controller.abort();
  }, [item]);

  const canSubmit = detail?.can_resolve && !saving && confirmed && decision && note.trim() &&
    /^\d+(\.\d{1,4})?$/.test(energy) && /^\d+(\.\d{1,4})?$/.test(fee) &&
    (decision !== 'debit' || (Boolean(detail.transaction?.account) && Number(fee) > 0));

  function useValues(time: number, kWh: number, amount: number) {
    setStopTime(time);
    setEnergy(String(Number(kWh.toFixed(4))));
    setFee(String(Number(amount.toFixed(4))));
    setConfirmed(false);
  }

  async function resolve() {
    if (!canSubmit || !detail?.transaction) return;
    setSaving(true);
    setError('');
    try {
      const result = await request<{ already_resolved: boolean; resolution: Audit }>(detailUrl(item, '/resolve'), {
        method: 'POST', body: JSON.stringify({ decision, expected_account: detail.transaction.account,
          energy, fee, sample_time: stopTime, note, confirmed: true }),
      });
      setDetail({ ...detail, can_resolve: false, resolution: result.resolution });
      setNotice(result.already_resolved ? '此交易已結案，以下為原操作紀錄。' : '交易已結案，操作紀錄已寫入。');
      onResolved();
    } catch (error) {
      setError(error instanceof Error ? error.message : '結案失敗。');
    } finally {
      setSaving(false);
    }
  }

  const history = detail?.resolution;
  const evidence = detail?.evidence;
  const snapshot = evidence?.snapshot;
  return (
    <Dialog open onClose={saving ? undefined : close} fullScreen={fullScreen} fullWidth maxWidth="lg"
      aria-labelledby="reconciliation-detail-title">
      <DialogTitle id="reconciliation-detail-title">交易 {item.transaction_id} · {item.charger_id}</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2.5}>
          {error && <Alert severity="error">{error}</Alert>}
          {notice && <Alert severity="success" role="status">{notice}</Alert>}
          {!detail && !error && <LinearProgress aria-label="讀取交易中" />}
          {detail && evidence && <>
            <Stack direction="row" flexWrap="wrap" gap={1.5} alignItems="center">
              <Chip size="small" label={reasonLabel(detail.review.reason)} color="warning" variant="outlined" />
              <Typography variant="body2">會員 {detail.transaction?.account || '—'}</Typography>
              <Typography variant="body2">模式 {detail.transaction?.mode ?? '—'}</Typography>
              <Typography variant="body2">開始 {formatToTaiwanTime(detail.transaction?.start_time ?? null)}</Typography>
            </Stack>
            {history && <Alert severity="success" icon={false}>
              <Typography variant="subtitle2">結案紀錄 · {history.operator} · {auditDate.format(history.resolved_at * 1000)}</Typography>
              <Typography variant="body2">核定 {number(history.energy)} kWh · {number(history.fee)} 元 · 實際扣款 {number(history.debited_amount)} 元</Typography>
              <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{history.note}</Typography>
            </Alert>}
            <Box>
              <Typography variant="subtitle1" sx={{ mb: 1 }}>電表與費用紀錄</Typography>
              {snapshot && <Paper variant="outlined" sx={{ p: 1.5, mb: 1.5 }}>
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ xs: 'start', sm: 'center' }}>
                  <Typography variant="body2" flexGrow={1}>已保存快照 · {formatToTaiwanTime(snapshot.stop_time)} · {number(snapshot.energy)} kWh · {number(snapshot.fee)} 元</Typography>
                  {detail.can_resolve && snapshot.account === detail.transaction?.account &&
                    <Button size="small" onClick={() => useValues(snapshot.stop_time, snapshot.energy, snapshot.fee)}>帶入快照</Button>}
                </Stack>
              </Paper>}
              {evidence.status !== 'available' && <Alert severity="info">{evidence.status === 'missing' ? '此交易沒有電表日誌。' : '目前無法讀取交易日誌。'}</Alert>}
              {evidence.status === 'available' && !evidence.header_matches &&
                <Alert severity="warning">日誌身分無法核對，表中讀值僅供查核。</Alert>}
              {evidence.invalid_lines > 0 && <Typography variant="body2" color="warning.main">有 {evidence.invalid_lines} 行日誌缺漏或格式異常。</Typography>}
              {evidence.samples.length > 0 && <>
                <Typography variant="caption" color="text.secondary">起始電表 {number(evidence.meter_start)} kWh · 顯示最近 {evidence.samples.length}／{evidence.sample_count} 筆</Typography>
                <TableContainer component={Paper} variant="outlined" sx={{ maxHeight: 264, mt: 0.5 }}>
                  <Table size="small" stickyHeader aria-label="電表與費用紀錄" sx={{ minWidth: 665 }}>
                    <TableHead><TableRow><TableCell>採樣時間</TableCell><TableCell align="right">電表 kWh</TableCell>
                      <TableCell align="right">累計 kWh</TableCell><TableCell align="right">累計費用（元）</TableCell>
                      <TableCell align="right">時段單價</TableCell><TableCell>紀錄</TableCell></TableRow></TableHead>
                    <TableBody>{evidence.samples.map((sample, index) => (
                      <TableRow key={`${sample.time}-${index}`}>
                        <TableCell>{formatToTaiwanTime(sample.time)}</TableCell><TableCell align="right">{number(sample.meter)}</TableCell>
                        <TableCell align="right">{number(sample.energy)}</TableCell><TableCell align="right">{number(sample.fee)}</TableCell>
                        <TableCell align="right">{number(sample.tou_price)}</TableCell>
                        <TableCell>{sample.is_stop ? '停充' : '採樣'} {detail.can_resolve && evidence.header_matches &&
                          sample.energy !== null && sample.fee !== null && sample.time !== null &&
                          <Button size="small" onClick={() => useValues(sample.time!, sample.energy!, sample.fee!)}>帶入</Button>}</TableCell>
                      </TableRow>))}</TableBody>
                  </Table>
                </TableContainer>
              </>}
            </Box>
            {!history && !detail.can_resolve && <Alert severity="info">{!detail.permitted ? '此帳號可檢視。結案需要管理權限 9。' :
              detail.transaction?.stop_time != null ? '這筆交易已結算。' : '交易身分無法確認，請先核對原始資料。'}</Alert>}
            {detail.can_resolve && <Paper variant="outlined" sx={{ p: 2 }}>
              <Stack spacing={1.5}>
                <Typography variant="subtitle1">人工結案</Typography>
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
                  <TextField select label="處理方式" value={decision} onChange={event => { setDecision(event.target.value as Decision); setConfirmed(false); }} fullWidth>
                    <MenuItem value="debit" disabled={!detail.transaction?.account}>從會員餘額扣款</MenuItem>
                    <MenuItem value="record_only">只結案，餘額不變</MenuItem>
                  </TextField>
                  <TextField label="核定用電量（kWh）" value={energy} onChange={event => { setEnergy(event.target.value); setConfirmed(false); }} inputProps={{ inputMode: 'decimal' }} fullWidth />
                  <TextField label="核定費用（元）" value={fee} onChange={event => { setFee(event.target.value); setConfirmed(false); }} inputProps={{ inputMode: 'decimal' }} fullWidth />
                </Stack>
                <Stack direction="row" flexWrap="wrap" gap={1} alignItems="center">
                  <Typography variant="body2" color="text.secondary">停止時間 {stopTime === null ? '以結案時間記帳' : formatToTaiwanTime(stopTime)}</Typography>
                  {stopTime !== null && <Button size="small" onClick={() => { setStopTime(null); setConfirmed(false); }}>改用結案時間</Button>}
                </Stack>
                <TextField label="對帳備註" helperText="填寫核對依據。已另行收費可選「只結案」並註明。免收時，核定費用填 0。"
                  multiline minRows={2} value={note} inputProps={{ maxLength: 1000 }}
                  FormHelperTextProps={{ sx: { color: 'text.secondary' } }}
                  onChange={event => { setNote(event.target.value); setConfirmed(false); }} />
                <FormControlLabel control={<Checkbox checked={confirmed} onChange={event => setConfirmed(event.target.checked)} />}
                  label={decision === 'debit' ? '我已核對收費紀錄，確認此筆費用尚未扣款。' : '我已核對電量、費用及結案方式。'} />
              </Stack>
            </Paper>}
          </>}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={close} disabled={saving}>關閉</Button>
        {detail?.can_resolve && <Button variant="contained" color={decision === 'debit' ? 'warning' : 'primary'}
          disabled={!canSubmit} onClick={resolve}>
          {saving ? '結案中…' : decision === 'debit' && Number(fee) > 0 ? `確認結案並扣款 ${number(Number(fee))} 元` : '確認結案'}
        </Button>}
      </DialogActions>
    </Dialog>
  );
}

export default function ModbusReconciliationPage() {
  const [tab, setTab] = useState<'pending' | 'history'>('pending');
  const [pending, setPending] = useState<Review[]>([]);
  const [history, setHistory] = useState<{ items: Audit[]; has_more: boolean }>({ items: [], has_more: false });
  const [offset, setOffset] = useState(0);
  const [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<Key | null>(null);
  const reload = useCallback(() => setRefresh(value => value + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    const load = tab === 'pending'
      ? request<Review[]>(endpoint, { signal: controller.signal }).then(setPending)
      : request<{ items: Audit[]; has_more: boolean }>(`${endpoint}/history?offset=${offset}`, { signal: controller.signal }).then(setHistory);
    load.catch(error => { if (!controller.signal.aborted) setError(error.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [tab, offset, refresh]);

  const empty = !error && !loading && (tab === 'pending' ? !pending.length : !history.items.length);
  return (
    <Stack spacing={2} sx={{ maxWidth: 1280, mx: 'auto', py: 1.5 }}>
      <Stack direction="row" spacing={2} alignItems="center" justifyContent="space-between">
        <Typography component="h1" variant="h5">Modbus 人工對帳</Typography>
        <Button startIcon={<RefreshIcon />} onClick={reload}>重新整理</Button>
      </Stack>
      {error && <Alert severity="error">{error}</Alert>}
      <Paper variant="outlined" sx={{ overflow: 'hidden' }}>
        <Tabs value={tab} onChange={(_, next) => { setTab(next); setOffset(0); }} aria-label="對帳項目">
          <Tab value="pending" label="待對帳" /><Tab value="history" label="結案紀錄" />
        </Tabs>
        {loading && <LinearProgress aria-label="讀取對帳項目中" />}
        {empty && <Typography color="text.secondary" sx={{ p: 4, textAlign: 'center' }}>
          {tab === 'pending' ? '目前沒有待對帳交易。' : '目前沒有結案紀錄。'}
        </Typography>}
        {!loading && !error && !empty && <TableContainer>
          {tab === 'pending' ? <Table aria-label="待對帳交易" sx={{ minWidth: 550 }}>
            <TableHead><TableRow><TableCell>交易編號</TableCell><TableCell>充電樁</TableCell><TableCell>對帳原因</TableCell>
              <TableCell>標記時間</TableCell><TableCell align="right">操作</TableCell></TableRow></TableHead>
            <TableBody>{pending.map(row => <TableRow hover key={`${row.charger_id}-${row.transaction_id}`}>
              <TableCell>{row.transaction_id}</TableCell><TableCell>{row.charger_id}</TableCell>
              <TableCell>{reasonLabel(row.reason)}</TableCell><TableCell>{row.marked_at ? auditDate.format(row.marked_at * 1000) : '—'}</TableCell>
              <TableCell align="right"><Button onClick={() => setSelected(row)}>查看對帳</Button></TableCell>
            </TableRow>)}</TableBody>
          </Table> : <Table aria-label="結案操作紀錄" sx={{ minWidth: 690 }}>
            <TableHead><TableRow><TableCell>結案時間</TableCell><TableCell>充電樁／交易</TableCell><TableCell>操作人員</TableCell>
              <TableCell>處理方式</TableCell><TableCell align="right">扣款（元）</TableCell><TableCell align="right">操作</TableCell></TableRow></TableHead>
            <TableBody>{history.items.map(row => <TableRow hover key={`${row.charger_id}-${row.transaction_id}`}>
              <TableCell>{auditDate.format(row.resolved_at * 1000)}</TableCell><TableCell>{row.charger_id}／{row.transaction_id}</TableCell>
              <TableCell>{row.operator}</TableCell><TableCell>{row.decision === 'debit' ? '餘額扣款' : '只結案'}</TableCell>
              <TableCell align="right">{number(row.debited_amount)}</TableCell>
              <TableCell align="right"><Button onClick={() => setSelected(row)}>查看紀錄</Button></TableCell>
            </TableRow>)}</TableBody>
          </Table>}
        </TableContainer>}
        {tab === 'history' && (offset > 0 || history.has_more) && <Stack direction="row" justifyContent="end" spacing={1} sx={{ px: 2, py: 1 }}>
          <Button disabled={!offset || loading} onClick={() => setOffset(value => value - 30)}>上一頁</Button>
          <Button disabled={!history.has_more || loading} onClick={() => setOffset(value => value + 30)}>下一頁</Button>
        </Stack>}
      </Paper>
      {selected && <ReviewDetail item={selected} close={() => setSelected(null)} onResolved={reload} />}
    </Stack>
  );
}
