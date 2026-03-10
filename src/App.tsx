import React, { useState, useEffect, useRef } from 'react';
import { 
  Beaker, 
  ClipboardCheck, 
  Send, 
  History, 
  LogOut, 
  User, 
  Calendar, 
  FileText, 
  Camera, 
  CheckCircle2, 
  Clock, 
  Search,
  Filter,
  AlertCircle,
  Loader2,
  ChevronRight,
  Image as ImageIcon,
  X,
  Download,
  BarChart3
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';

// --- Types ---
type Role = 'pustu' | 'lab';

interface User {
  id: number;
  username: string;
  role: Role;
  display_name: string;
}

interface Patient {
  id?: number;
  patient_name: string;
  lab_number: string;
  sample_types: string[];
}

interface Shipment {
  id: number;
  pustu_id: number;
  pustu_name: string;
  shipment_date: string;
  photo_url: string;
  status: 'pending' | 'received' | 'rejected';
  received_at: string | null;
  receiver_name: string | null;
  rejection_reason: string | null;
  created_at: string;
  patients: Patient[];
}

const SAMPLE_OPTIONS = ['EDTA', 'Serum', 'Urine', 'Sputum', 'HPV DNA'];

// --- Components ---

const Logo = ({ className = "" }: { className?: string }) => (
  <div className={`flex items-center gap-3 ${className}`}>
    <div className="relative">
      <div className="absolute -inset-1 bg-gradient-to-tr from-emerald-600 to-teal-400 rounded-xl blur opacity-25 group-hover:opacity-50 transition duration-1000 group-hover:duration-200"></div>
      <div className="relative flex items-center justify-center w-12 h-12 bg-white rounded-xl shadow-lg border border-emerald-50">
        <Beaker className="w-7 h-7 text-emerald-600" />
        <div className="absolute -top-1 -right-1 w-4 h-4 bg-teal-500 rounded-full border-2 border-white flex items-center justify-center">
          <div className="w-1.5 h-1.5 bg-white rounded-full animate-pulse" />
        </div>
      </div>
    </div>
    <div className="flex flex-col">
      <span className="text-xl font-extrabold tracking-tight text-slate-900 leading-none">
        LAB<span className="text-emerald-600">SENEN</span>
      </span>
      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mt-1">
        Digital Tracking System
      </span>
    </div>
  </div>
);

const ReportsPage = ({ user }: { user: User }) => {
  const [pustus, setPustus] = useState<{id: number, display_name: string}[]>([]);
  const [reportData, setReportData] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  
  // Filters
  const [pustuId, setPustuId] = useState(user.role === 'pustu' ? String(user.id) : 'all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sampleType, setSampleType] = useState('all');
  const [status, setStatus] = useState('all');

  const setDateRange = (months: number) => {
    const end = new Date();
    const start = new Date();
    start.setMonth(start.getMonth() - months);
    
    setEndDate(end.toISOString().split('T')[0]);
    setStartDate(start.toISOString().split('T')[0]);
  };

  useEffect(() => {
    const fetchPustus = async () => {
      try {
        const res = await fetch('/api/pustus');
        const data = await res.json();
        setPustus(data);
      } catch (err) {
        console.error(err);
      }
    };
    fetchPustus();
  }, []);

  const fetchReport = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        pustu_id: pustuId,
        start_date: startDate,
        end_date: endDate,
        sample_type: sampleType,
        status: status
      });
      const res = await fetch(`/api/reports?${params.toString()}`);
      const data = await res.json();
      setReportData(data);
    } catch (err) {
      console.error(err);
      alert('Gagal mengambil data laporan');
    } finally {
      setLoading(false);
    }
  };

  const exportCSV = () => {
    if (reportData.length === 0) return;
    
    const headers = ['Pustu', 'Tgl Kirim', 'Pasien', 'No Lab', 'Jenis Sampel', 'Status', 'Tgl Terima', 'Alasan Penolakan'];
    const rows = reportData.map(row => [
      row.pustu_name,
      row.shipment_date,
      row.patient_name,
      row.lab_number,
      row.sample_types.join(', '),
      row.status === 'received' ? 'Diterima' : row.status === 'rejected' ? 'Ditolak' : 'Menunggu',
      row.received_at ? row.received_at.split('T')[0] : '-',
      row.rejection_reason || '-'
    ]);

    const csvContent = [
      headers.join(','),
      ...rows.map(r => r.map(c => `"${c}"`).join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `Laporan_Sampel_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const exportPDF = () => {
    if (reportData.length === 0) return;

    const doc = new jsPDF();
    doc.setFontSize(18);
    doc.text('Laporan Ringkasan Data Sampel', 14, 22);
    doc.setFontSize(11);
    doc.setTextColor(100);
    doc.text(`Dicetak pada: ${new Date().toLocaleString('id-ID')}`, 14, 30);
    
    const tableColumn = ['Pustu', 'Tgl Kirim', 'Pasien', 'No Lab', 'Jenis Sampel', 'Status', 'Tgl Terima', 'Alasan Penolakan'];
    const tableRows = reportData.map(row => [
      row.pustu_name,
      row.shipment_date,
      row.patient_name,
      row.lab_number,
      row.sample_types.join(', '),
      row.status === 'received' ? 'Diterima' : row.status === 'rejected' ? 'Ditolak' : 'Menunggu',
      row.received_at ? new Date(row.received_at).toLocaleDateString('id-ID') : '-',
      row.rejection_reason || '-'
    ]);

    autoTable(doc, {
      head: [tableColumn],
      body: tableRows,
      startY: 40,
      theme: 'grid',
      headStyles: { fillColor: [5, 150, 105] }, // emerald-600
      styles: { fontSize: 8 }
    });

    doc.save(`Laporan_Sampel_${new Date().toISOString().split('T')[0]}.pdf`);
  };

  const exportExcel = () => {
    if (reportData.length === 0) return;

    const headers = ['Pustu', 'Tgl Kirim', 'Pasien', 'No Lab', 'Jenis Sampel', 'Status', 'Tgl Terima', 'Alasan Penolakan'];
    const rows = reportData.map(row => [
      row.pustu_name,
      row.shipment_date,
      row.patient_name,
      row.lab_number,
      row.sample_types.join(', '),
      row.status === 'received' ? 'Diterima' : row.status === 'rejected' ? 'Ditolak' : 'Menunggu',
      row.received_at ? new Date(row.received_at).toLocaleDateString('id-ID') : '-',
      row.rejection_reason || '-'
    ]);

    const worksheet = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Laporan Sampel");

    // Auto-size columns
    const colWidths = headers.map((h, i) => {
      let maxLen = h.length;
      rows.forEach(r => {
        const cellValue = String(r[i] || '');
        if (cellValue.length > maxLen) maxLen = cellValue.length;
      });
      return { wch: maxLen + 2 };
    });
    worksheet['!cols'] = colWidths;

    XLSX.writeFile(workbook, `Laporan_Sampel_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  return (
    <div className="space-y-6">
      <div className="glass p-8 rounded-[2rem]">
        <h3 className="text-lg font-bold text-slate-800 mb-6 flex items-center gap-2">
          <Filter size={20} className="text-emerald-600" />
          Filter Laporan
        </h3>
        
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-6">
          <div className="space-y-2">
            <label className="text-[10px] font-bold text-slate-400 uppercase ml-1 tracking-wider">Asal Pustu</label>
            <select
              value={pustuId}
              onChange={(e) => setPustuId(e.target.value)}
              disabled={user.role === 'pustu'}
              className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm outline-none focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all disabled:opacity-60 disabled:cursor-not-allowed"
            >
              <option value="all">Semua Pustu</option>
              {pustus.map(p => (
                <option key={p.id} value={p.id}>{p.display_name}</option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <label className="text-[10px] font-bold text-slate-400 uppercase ml-1 tracking-wider">Rentang Cepat</label>
            <div className="flex gap-2">
              {[1, 6, 12].map(m => (
                <button 
                  key={m}
                  onClick={() => setDateRange(m)}
                  className="flex-1 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[10px] font-bold text-slate-600 hover:bg-emerald-50 hover:border-emerald-200 hover:text-emerald-600 transition-all"
                >
                  {m === 12 ? '1 Thn' : `${m} Bln`}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-[10px] font-bold text-slate-400 uppercase ml-1 tracking-wider">Dari Tanggal</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm outline-none focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all"
            />
          </div>

          <div className="space-y-2">
            <label className="text-[10px] font-bold text-slate-400 uppercase ml-1 tracking-wider">Sampai Tanggal</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm outline-none focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all"
            />
          </div>

          <div className="space-y-2">
            <label className="text-[10px] font-bold text-slate-400 uppercase ml-1 tracking-wider">Jenis Sampel</label>
            <select
              value={sampleType}
              onChange={(e) => setSampleType(e.target.value)}
              className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm outline-none focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all"
            >
              <option value="all">Semua Jenis</option>
              {SAMPLE_OPTIONS.map(opt => (
                <option key={opt} value={opt}>{opt}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap gap-3">
          <button
            onClick={fetchReport}
            disabled={loading}
            className="btn-primary flex items-center gap-2"
          >
            {loading ? <Loader2 className="animate-spin" size={18} /> : <Search size={18} />}
            Tampilkan Laporan
          </button>
          
          {reportData.length > 0 && (
            <>
              <button
                onClick={exportExcel}
                className="px-6 py-2.5 bg-white border border-slate-200 text-slate-700 font-bold rounded-2xl hover:bg-slate-50 transition-all flex items-center gap-2"
              >
                <Download size={18} className="text-emerald-600" />
                Ekspor Excel
              </button>
              <button
                onClick={exportPDF}
                className="px-6 py-2.5 bg-white border border-slate-200 text-slate-700 font-bold rounded-2xl hover:bg-slate-50 transition-all flex items-center gap-2"
              >
                <FileText size={18} className="text-red-600" />
                Ekspor PDF
              </button>
            </>
          )}
        </div>
      </div>

      <div className="glass rounded-[2rem] overflow-hidden">
        <div className="px-8 py-6 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
            <ClipboardCheck size={18} className="text-emerald-600" />
            Detail Laporan Sampel
          </h3>
          <span className="px-4 py-1.5 bg-emerald-50 text-emerald-700 text-[10px] font-extrabold rounded-full uppercase tracking-wider">
            {reportData.length} Data Ditemukan
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr className="bg-slate-50/50 text-left">
                <th className="px-8 py-4 text-[10px] font-extrabold text-slate-400 uppercase tracking-widest border-b border-slate-100">Asal Pustu</th>
                <th className="px-8 py-4 text-[10px] font-extrabold text-slate-400 uppercase tracking-widest border-b border-slate-100">Tgl Kirim</th>
                <th className="px-8 py-4 text-[10px] font-extrabold text-slate-400 uppercase tracking-widest border-b border-slate-100">Nama Pasien</th>
                <th className="px-8 py-4 text-[10px] font-extrabold text-slate-400 uppercase tracking-widest border-b border-slate-100">No. Lab</th>
                <th className="px-8 py-4 text-[10px] font-extrabold text-slate-400 uppercase tracking-widest border-b border-slate-100">Jenis Sampel</th>
                <th className="px-8 py-4 text-[10px] font-extrabold text-slate-400 uppercase tracking-widest border-b border-slate-100">Status</th>
                <th className="px-8 py-4 text-[10px] font-extrabold text-slate-400 uppercase tracking-widest border-b border-slate-100">Tgl Terima</th>
                <th className="px-8 py-4 text-[10px] font-extrabold text-slate-400 uppercase tracking-widest border-b border-slate-100">Alasan Penolakan</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-8 py-20 text-center text-slate-400">
                    <div className="flex flex-col items-center gap-3">
                      <Loader2 className="animate-spin text-emerald-600" size={32} />
                      <p className="font-medium">Memuat data laporan...</p>
                    </div>
                  </td>
                </tr>
              ) : reportData.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-8 py-20 text-center text-slate-400">
                    <div className="flex flex-col items-center gap-3">
                      <div className="w-16 h-16 bg-slate-50 rounded-2xl flex items-center justify-center text-slate-200">
                        <BarChart3 size={32} />
                      </div>
                      <p className="font-medium">Belum ada data untuk ditampilkan</p>
                    </div>
                  </td>
                </tr>
              ) : (
                reportData.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/50 transition-colors text-sm border-b border-slate-50">
                    <td className="px-8 py-5 font-bold text-slate-700">{row.pustu_name}</td>
                    <td className="px-8 py-5 text-slate-500">{row.shipment_date}</td>
                    <td className="px-8 py-5 font-semibold text-slate-800">{row.patient_name}</td>
                    <td className="px-8 py-5 font-mono text-xs text-slate-400">{row.lab_number}</td>
                    <td className="px-8 py-5">
                      <div className="flex flex-wrap gap-1.5">
                        {row.sample_types.map((t: string) => (
                          <span key={t} className="px-2 py-0.5 bg-slate-100 text-[10px] font-bold rounded-lg text-slate-500">
                            {t}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-8 py-5">
                      <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                        row.status === 'received' 
                          ? 'bg-emerald-100 text-emerald-700' 
                          : row.status === 'rejected'
                          ? 'bg-red-100 text-red-700'
                          : 'bg-amber-100 text-amber-700'
                      }`}>
                        {row.status === 'received' ? 'Diterima' : row.status === 'rejected' ? 'Ditolak' : 'Menunggu'}
                      </span>
                    </td>
                    <td className="px-8 py-5 text-xs text-slate-500 font-medium">
                      {row.received_at ? new Date(row.received_at).toLocaleDateString('id-ID') : '-'}
                    </td>
                    <td className="px-8 py-5 text-xs text-slate-500 font-medium italic">
                      {row.rejection_reason || '-'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

const LoginPage = ({ onLogin }: { onLogin: (user: User) => void }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (res.ok) {
        onLogin(data);
      } else {
        setError(data.error);
      }
    } catch (err) {
      setError('Gagal terhubung ke server');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] p-4 relative overflow-hidden">
      {/* Decorative Elements */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none">
        <div className="absolute -top-24 -left-24 w-96 h-96 bg-emerald-100/50 rounded-full blur-3xl" />
        <div className="absolute -bottom-24 -right-24 w-96 h-96 bg-teal-100/50 rounded-full blur-3xl" />
      </div>

      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md relative"
      >
        <div className="glass p-8 rounded-[2.5rem] shadow-2xl shadow-emerald-900/5">
          <div className="flex flex-col items-center mb-10">
            <Logo className="mb-6 scale-110" />
            <h2 className="text-2xl font-bold text-slate-900">Selamat Datang</h2>
            <p className="text-slate-500 text-sm mt-1">Silakan masuk ke akun Anda</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            {error && (
              <motion.div 
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="p-4 bg-red-50 border border-red-100 text-red-600 text-sm rounded-2xl flex items-center gap-2"
              >
                <AlertCircle size={18} />
                {error}
              </motion.div>
            )}

            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-500 uppercase ml-1">Username</label>
              <div className="relative">
                <User className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full pl-12 pr-4 py-3.5 bg-slate-50/50 border border-slate-200 rounded-2xl outline-none focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all"
                  placeholder="Masukkan username"
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-500 uppercase ml-1">Password</label>
              <div className="relative">
                <Clock className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-12 pr-4 py-3.5 bg-slate-50/50 border border-slate-200 rounded-2xl outline-none focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all"
                  placeholder="••••••••"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-4 rounded-2xl shadow-lg shadow-emerald-600/20 transition-all active:scale-[0.98] disabled:opacity-70 flex items-center justify-center gap-2"
            >
              {loading ? <Loader2 className="animate-spin" /> : 'Masuk Sekarang'}
              {!loading && <ChevronRight size={18} />}
            </button>
          </form>
          
          <div className="mt-8 text-center">
            <p className="text-xs text-slate-400 font-medium">
              &copy; 2026 Puskesmas Senen. All rights reserved.
            </p>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

const PustuDashboard = ({ user, onLogout }: { user: User, onLogout: () => void }) => {
  const [activeTab, setActiveTab] = useState<'input' | 'history' | 'reports'>('input');
  const [shipments, setShipments] = useState<Shipment[]>([]);
  const [loading, setLoading] = useState(false);
  
  // Form State
  const [shipmentDate, setShipmentDate] = useState(new Date().toISOString().split('T')[0]);
  const [patients, setPatients] = useState<Patient[]>([
    { patient_name: '', lab_number: '', sample_types: [] }
  ]);
  const [photo, setPhoto] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchHistory = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/shipments?role=pustu&pustu_id=${user.id}`);
      if (!res.ok) throw new Error('Gagal mengambil riwayat');
      const data = await res.json();
      setShipments(data);
    } catch (err) {
      console.error(err);
      alert('Gagal memuat riwayat pengiriman');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'history') {
      fetchHistory();
    }
  }, [activeTab]);

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) { // 5MB limit
        alert('Ukuran foto terlalu besar. Maksimal 5MB.');
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setPhoto(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const addPatient = () => {
    setPatients([{ patient_name: '', lab_number: '', sample_types: [] }, ...patients]);
  };

  const removePatient = (index: number) => {
    if (patients.length > 1) {
      setPatients(patients.filter((_, i) => i !== index));
    }
  };

  const updatePatient = (index: number, field: keyof Patient, value: any) => {
    const newPatients = [...patients];
    newPatients[index] = { ...newPatients[index], [field]: value };
    setPatients(newPatients);
  };

  const toggleType = (patientIndex: number, type: string) => {
    const newPatients = [...patients];
    const currentTypes = newPatients[patientIndex].sample_types;
    if (currentTypes.includes(type)) {
      newPatients[patientIndex].sample_types = currentTypes.filter(t => t !== type);
    } else {
      newPatients[patientIndex].sample_types = [...currentTypes, type];
    }
    setPatients(newPatients);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validation
    for (const p of patients) {
      if (!p.patient_name || !p.lab_number || p.sample_types.length === 0) {
        alert('Lengkapi semua data pasien dan pilih minimal satu jenis sampel untuk setiap pasien');
        return;
      }
    }
    
    if (!photo) {
      alert('Unggah bukti foto sampel');
      return;
    }

    setSubmitting(true);
    try {
      console.log('Sending shipment data...', {
        pustu_id: user.id,
        date: shipmentDate,
        patientsCount: patients.length,
        photoSize: photo.length
      });

      const res = await fetch('/api/shipments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pustu_id: user.id,
          shipment_date: shipmentDate,
          photo_url: photo,
          patients: patients
        }),
      });
      
      let data;
      const contentType = res.headers.get('content-type');
      if (contentType && contentType.includes('application/json')) {
        data = await res.json();
      } else {
        const text = await res.text();
        throw new Error(text || `Server error: ${res.status}`);
      }
      
      if (res.ok) {
        alert('Pengiriman berhasil dikirim!');
        setPatients([{ patient_name: '', lab_number: '', sample_types: [] }]);
        setPhoto(null);
        setActiveTab('history');
      } else {
        alert('Gagal mengirim: ' + (data.error || 'Terjadi kesalahan pada server'));
      }
    } catch (err) {
      console.error('Submission error:', err);
      alert('Gagal mengirim sampel: ' + (err instanceof Error ? err.message : 'Tidak dapat terhubung ke server'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-20">
            <Logo />
            
            <div className="flex items-center gap-6">
              <div className="hidden md:flex flex-col items-end">
                <span className="text-sm font-bold text-slate-900">{user.display_name}</span>
                <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider">Petugas Pustu</span>
              </div>
              <button
                onClick={onLogout}
                className="p-2.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all"
                title="Keluar"
              >
                <LogOut size={20} />
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-8">
        {/* Tabs */}
        <div className="flex glass p-1.5 rounded-[1.5rem] mb-10 max-w-md mx-auto">
          <button
            onClick={() => setActiveTab('input')}
            className={`flex-1 py-3 rounded-2xl text-sm font-bold transition-all flex items-center justify-center gap-2 ${
              activeTab === 'input' ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/20' : 'text-slate-500 hover:bg-slate-50'
            }`}
          >
            <Send size={16} />
            Kirim Sampel
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`flex-1 py-3 rounded-2xl text-sm font-bold transition-all flex items-center justify-center gap-2 ${
              activeTab === 'history' ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/20' : 'text-slate-500 hover:bg-slate-50'
            }`}
          >
            <History size={16} />
            Riwayat
          </button>
          <button
            onClick={() => setActiveTab('reports')}
            className={`flex-1 py-3 rounded-2xl text-sm font-bold transition-all flex items-center justify-center gap-2 ${
              activeTab === 'reports' ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/20' : 'text-slate-500 hover:bg-slate-50'
            }`}
          >
            <FileText size={16} />
            Laporan
          </button>
        </div>

        <AnimatePresence mode="wait">
          {activeTab === 'input' ? (
            <motion.div
              key="input"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
            >
              {/* Stats Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-10">
                <div className="glass p-8 rounded-[2rem] card-hover">
                  <p className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest mb-2">Total Kirim</p>
                  <p className="text-4xl font-black text-slate-900">{shipments.length}</p>
                </div>
                <div className="glass p-8 rounded-[2rem] card-hover">
                  <p className="text-[10px] font-extrabold text-amber-500 uppercase tracking-widest mb-2">Menunggu</p>
                  <p className="text-4xl font-black text-slate-900">{shipments.filter(s => s.status === 'pending').length}</p>
                </div>
                <div className="glass p-8 rounded-[2rem] card-hover">
                  <p className="text-[10px] font-extrabold text-emerald-500 uppercase tracking-widest mb-2">Diterima</p>
                  <p className="text-4xl font-black text-slate-900">{shipments.filter(s => s.status === 'received').length}</p>
                </div>
              </div>

              <div className="glass rounded-[2.5rem] overflow-hidden">
                <div className="p-8 border-b border-slate-100 bg-slate-50/30">
                  <h2 className="text-2xl font-extrabold text-slate-900">Form Pengiriman Sampel</h2>
                  <p className="text-slate-500 mt-1">Lengkapi data sampel yang akan dikirim ke Lab Senen</p>
                </div>
                
                <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-8">
                <div className="space-y-2 max-w-xs">
                  <label className="text-sm font-bold text-slate-700 flex items-center gap-2">
                    <Calendar size={16} className="text-emerald-600" />
                    Tanggal Pengiriman
                  </label>
                  <input
                    type="date"
                    value={shipmentDate}
                    onChange={(e) => setShipmentDate(e.target.value)}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 outline-none transition-all"
                    required
                  />
                </div>

                <div className="space-y-6">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-bold text-slate-800">Daftar Pasien</h3>
                    <button
                      type="button"
                      onClick={addPatient}
                      className="text-sm font-bold text-emerald-600 hover:text-emerald-700 flex items-center gap-1.5 px-4 py-2 bg-emerald-50 rounded-xl transition-all"
                    >
                      <X size={16} className="rotate-45" />
                      Tambah Pasien
                    </button>
                  </div>

                  <div className="space-y-6">
                    {patients.map((patient, index) => (
                      <div key={index} className="p-8 bg-slate-50/50 rounded-[2rem] border border-slate-100 relative group transition-all hover:bg-white hover:shadow-xl hover:shadow-slate-200/50">
                        {patients.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removePatient(index)}
                            className="absolute top-6 right-6 p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all"
                          >
                            <X size={18} />
                          </button>
                        )}
                        
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                          <div className="space-y-2">
                            <label className="text-[10px] font-bold text-slate-400 uppercase ml-1 tracking-wider">Nama Pasien</label>
                            <input
                              type="text"
                              value={patient.patient_name}
                              onChange={(e) => updatePatient(index, 'patient_name', e.target.value)}
                              placeholder="Nama Lengkap Pasien"
                              className="w-full px-4 py-3 bg-white border border-slate-200 rounded-2xl focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 outline-none text-sm transition-all"
                              required
                            />
                          </div>
                          <div className="space-y-2">
                            <label className="text-[10px] font-bold text-slate-400 uppercase ml-1 tracking-wider">Nomor Lab</label>
                            <input
                              type="text"
                              value={patient.lab_number}
                              onChange={(e) => updatePatient(index, 'lab_number', e.target.value)}
                              placeholder="Nomor Lab Pustu"
                              className="w-full px-4 py-3 bg-white border border-slate-200 rounded-2xl focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 outline-none text-sm transition-all"
                              required
                            />
                          </div>
                        </div>

                        <div className="space-y-3">
                          <label className="text-[10px] font-bold text-slate-400 uppercase ml-1 tracking-wider">Jenis Sampel</label>
                          <div className="flex flex-wrap gap-2">
                            {SAMPLE_OPTIONS.map(type => (
                              <button
                                key={type}
                                type="button"
                                onClick={() => toggleType(index, type)}
                                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all border-2 ${
                                  patient.sample_types.includes(type)
                                    ? 'bg-emerald-600 border-emerald-600 text-white shadow-lg shadow-emerald-600/20'
                                    : 'bg-white border-slate-200 text-slate-500 hover:border-emerald-300 hover:text-emerald-600'
                                }`}
                              >
                                {type}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-4">
                  <label className="text-sm font-bold text-gray-700">Bukti Foto Sampel (Seluruh Sampel)</label>
                  <div 
                    onClick={() => fileInputRef.current?.click()}
                    className="relative group cursor-pointer"
                  >
                    {photo ? (
                      <div className="relative rounded-2xl overflow-hidden border-2 border-emerald-500 aspect-video max-w-md">
                        <img src={photo} alt="Preview" className="w-full h-full object-cover" />
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white font-bold">
                          Ganti Foto
                        </div>
                      </div>
                    ) : (
                      <div className="border-2 border-dashed border-gray-200 rounded-2xl p-12 flex flex-col items-center justify-center gap-3 hover:border-emerald-400 hover:bg-emerald-50 transition-all max-w-md">
                        <div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center text-gray-400 group-hover:bg-emerald-100 group-hover:text-emerald-600 transition-colors">
                          <Camera size={24} />
                        </div>
                        <div className="text-center">
                          <p className="text-sm font-bold text-gray-700">Klik untuk unggah foto</p>
                          <p className="text-xs text-gray-400 mt-1">Format: JPG, PNG (Maks. 5MB)</p>
                        </div>
                      </div>
                    )}
                    <input 
                      type="file" 
                      ref={fileInputRef} 
                      onChange={handlePhotoChange} 
                      className="hidden" 
                      accept="image/*" 
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-4 rounded-2xl transition-all shadow-lg shadow-emerald-100 flex items-center justify-center gap-2 disabled:opacity-70"
                >
                  {submitting ? <Loader2 className="animate-spin" size={20} /> : (
                    <>
                      <Send size={20} />
                      Kirim ke Lab Senen
                    </>
                  )}
                </button>
              </form>
            </div>
          </motion.div>
          ) : activeTab === 'history' ? (
            <motion.div
              key="history"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-4"
            >
              {loading ? (
                <div className="flex flex-col items-center justify-center py-20 text-gray-400">
                  <Loader2 className="animate-spin mb-4" size={40} />
                  <p>Memuat riwayat pengiriman...</p>
                </div>
              ) : shipments.length === 0 ? (
                <div className="glass p-16 text-center">
                  <div className="w-20 h-20 bg-slate-50 rounded-3xl flex items-center justify-center text-slate-200 mx-auto mb-6">
                    <History size={40} />
                  </div>
                  <h3 className="text-xl font-bold text-slate-800">Belum ada riwayat</h3>
                  <p className="text-slate-400 mt-2 font-medium">Sampel yang Anda kirim akan muncul di sini</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-6">
                  {shipments.map(shipment => (
                    <div key={shipment.id} className="glass p-6 group hover:shadow-2xl hover:shadow-slate-200/50 transition-all flex flex-col sm:flex-row gap-6">
                      <div className="w-full sm:w-40 h-40 rounded-[1.5rem] overflow-hidden bg-slate-100 shrink-0 shadow-inner">
                        <img src={shipment.photo_url} alt="Sample" className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110" />
                      </div>
                      <div className="flex-1 min-w-0 flex flex-col justify-between">
                        <div>
                          <div className="flex items-start justify-between mb-3">
                            <div>
                              <h3 className="text-lg font-extrabold text-slate-800 truncate">
                                {shipment.patients.length} Pasien Terdaftar
                              </h3>
                              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mt-1">
                                {shipment.patients.map(p => p.patient_name).join(', ')}
                              </p>
                            </div>
                            <span className={`px-4 py-1.5 rounded-full text-[10px] font-extrabold uppercase tracking-widest shadow-sm ${
                              shipment.status === 'received' 
                                ? 'bg-emerald-100 text-emerald-700' 
                                : shipment.status === 'rejected'
                                ? 'bg-red-100 text-red-700'
                                : 'bg-amber-100 text-amber-700'
                            }`}>
                              {shipment.status === 'received' ? 'Diterima' : shipment.status === 'rejected' ? 'Ditolak' : 'Menunggu'}
                            </span>
                          </div>
                          
                          {shipment.status === 'rejected' && (
                            <div className="mt-3 p-4 bg-red-50 border border-red-100 rounded-2xl text-xs text-red-600">
                              <p className="font-bold mb-1 flex items-center gap-2">
                                <AlertCircle size={14} />
                                Alasan Penolakan:
                              </p>
                              <p className="font-medium opacity-90">{shipment.rejection_reason}</p>
                            </div>
                          )}
                        </div>
                        
                        <div className="flex flex-wrap items-center gap-6 mt-6 pt-6 border-t border-slate-50">
                          <div className="flex items-center gap-2 text-slate-500 font-bold text-xs">
                            <div className="w-8 h-8 rounded-lg bg-slate-50 flex items-center justify-center">
                              <Calendar size={14} className="text-slate-400" />
                            </div>
                            <span>Dikirim: {shipment.shipment_date}</span>
                          </div>
                          {shipment.status === 'received' && (
                            <div className="flex items-center gap-2 text-emerald-600 font-bold text-xs">
                              <div className="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center">
                                <CheckCircle2 size={14} className="text-emerald-500" />
                              </div>
                              <span>Diterima: {shipment.received_at?.split('T')[0]}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          ) : (
            <motion.div
              key="reports"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
            >
              <ReportsPage user={user} />
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
};

const LabDashboard = ({ user, onLogout }: { user: User, onLogout: () => void }) => {
  const [activeTab, setActiveTab] = useState<'verify' | 'reports'>('verify');
  const [shipments, setShipments] = useState<Shipment[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<string>('all');
  const [selectedShipment, setSelectedShipment] = useState<Shipment | null>(null);
  
  // Verification Form
  const [receiverName, setReceiverName] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [isRejecting, setIsRejecting] = useState(false);
  const [checkedSamples, setCheckedSamples] = useState<Record<number, string[]>>({});

  const fetchAllShipments = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/shipments?role=lab');
      const data = await res.json();
      setShipments(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAllShipments();
  }, []);

  useEffect(() => {
    if (selectedShipment) {
      const initial: Record<number, string[]> = {};
      selectedShipment.patients.forEach(p => {
        if (p.id) initial[p.id] = [...p.sample_types];
      });
      setCheckedSamples(initial);
      setReceiverName('');
      setRejectionReason('');
      setIsRejecting(false);
    }
  }, [selectedShipment]);

  const handleVerify = async (e: React.FormEvent, status: 'received' | 'rejected' = 'received') => {
    e.preventDefault();
    if (!selectedShipment) return;
    
    if (status === 'received') {
      const totalChecked = Object.values(checkedSamples).flat().length;
      if (totalChecked === 0) {
        alert('Pilih minimal satu sampel untuk diterima');
        return;
      }
    }

    if (status === 'rejected' && !rejectionReason.trim()) {
      alert('Mohon masukkan alasan penolakan');
      return;
    }

    setVerifying(true);
    try {
      const res = await fetch(`/api/shipments/${selectedShipment.id}/verify`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          receiver_name: receiverName,
          received_at: new Date().toISOString(),
          status: status,
          rejection_reason: status === 'rejected' ? rejectionReason : null,
          checked_samples: checkedSamples
        }),
      });
      if (res.ok) {
        alert(status === 'received' ? 'Pengiriman berhasil diverifikasi!' : 'Pengiriman ditolak');
        setSelectedShipment(null);
        setReceiverName('');
        setRejectionReason('');
        setIsRejecting(false);
        fetchAllShipments();
      }
    } catch (err) {
      alert('Gagal memproses pengiriman');
    } finally {
      setVerifying(false);
    }
  };

  const filteredShipments = shipments.filter(s => {
    const matchesSearch = s.patients.some(p => 
      p.patient_name.toLowerCase().includes(search.toLowerCase()) || 
      p.lab_number.toLowerCase().includes(search.toLowerCase())
    ) || s.pustu_name.toLowerCase().includes(search.toLowerCase());
    const matchesFilter = filter === 'all' || s.status === filter;
    return matchesSearch && matchesFilter;
  });

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-20">
            <Logo />
            
            <div className="flex items-center gap-6">
              <div className="hidden md:flex flex-col items-end">
                <span className="text-sm font-bold text-slate-900">{user.display_name}</span>
                <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider">Petugas Laboratorium</span>
              </div>
              <button
                onClick={onLogout}
                className="p-2.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all"
                title="Keluar"
              >
                <LogOut size={20} />
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-8">
        {/* Navigation Tabs */}
        <div className="flex glass p-1.5 rounded-[1.5rem] mb-10 max-w-sm mx-auto">
          <button
            onClick={() => setActiveTab('verify')}
            className={`flex-1 py-3 rounded-2xl text-sm font-bold transition-all flex items-center justify-center gap-2 ${
              activeTab === 'verify' ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/20' : 'text-slate-500 hover:bg-slate-50'
            }`}
          >
            <ClipboardCheck size={16} />
            Verifikasi
          </button>
          <button
            onClick={() => setActiveTab('reports')}
            className={`flex-1 py-3 rounded-2xl text-sm font-bold transition-all flex items-center justify-center gap-2 ${
              activeTab === 'reports' ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/20' : 'text-slate-500 hover:bg-slate-50'
            }`}
          >
            <BarChart3 size={16} />
            Laporan
          </button>
        </div>

        <AnimatePresence mode="wait">
          {activeTab === 'verify' ? (
            <motion.div
              key="verify"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
            >
              {/* Stats & Controls */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-10">
                <div className="glass p-8 rounded-[2rem] card-hover">
                  <p className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest mb-2">Total Pengiriman</p>
                  <p className="text-4xl font-black text-slate-900">{shipments.length}</p>
                </div>
                <div className="glass p-8 rounded-[2rem] card-hover">
                  <p className="text-[10px] font-extrabold text-amber-500 uppercase tracking-widest mb-2">Menunggu</p>
                  <p className="text-4xl font-black text-slate-900">{shipments.filter(s => s.status === 'pending').length}</p>
                </div>
                <div className="glass p-8 rounded-[2rem] card-hover">
                  <p className="text-[10px] font-extrabold text-emerald-500 uppercase tracking-widest mb-2">Diterima</p>
                  <p className="text-4xl font-black text-slate-900">{shipments.filter(s => s.status === 'received').length}</p>
                </div>
              </div>

              {/* Filters */}
              <div className="flex flex-col sm:flex-row gap-4 mb-8">
                <div className="relative flex-1">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
                  <input
                    type="text"
                    placeholder="Cari pasien, nomor lab, atau pustu..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="w-full pl-12 pr-4 py-4 bg-white border border-slate-200 rounded-[1.5rem] focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 outline-none shadow-sm transition-all"
                  />
                </div>
                <div className="flex gap-3">
                  <select
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                    className="px-6 py-4 bg-white border border-slate-200 rounded-[1.5rem] focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 outline-none shadow-sm text-sm font-bold text-slate-600 transition-all"
                  >
                    <option value="all">Semua Status</option>
                    <option value="pending">Menunggu</option>
                    <option value="received">Diterima</option>
                    <option value="rejected">Ditolak</option>
                  </select>
                  <button 
                    onClick={fetchAllShipments}
                    className="p-4 bg-white border border-slate-200 rounded-[1.5rem] hover:bg-slate-50 transition-all shadow-sm text-slate-500 hover:text-emerald-600"
                  >
                    <History size={24} />
                  </button>
                </div>
              </div>

              {/* Table/List */}
              <div className="glass rounded-[2.5rem] overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead>
                      <tr className="bg-slate-50/50 text-slate-400 text-[10px] font-extrabold uppercase tracking-widest border-b border-slate-100">
                        <th className="px-8 py-5">Asal Pustu</th>
                        <th className="px-8 py-5">Daftar Pasien</th>
                        <th className="px-8 py-5">Tgl Kirim</th>
                        <th className="px-8 py-5">Status</th>
                        <th className="px-8 py-5">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                      {loading ? (
                        <tr>
                          <td colSpan={5} className="px-8 py-24 text-center text-slate-400">
                            <Loader2 className="animate-spin mx-auto mb-4 text-emerald-600" size={32} />
                            <p className="font-bold">Memuat data...</p>
                          </td>
                        </tr>
                      ) : filteredShipments.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-8 py-24 text-center text-slate-400">
                            <div className="flex flex-col items-center gap-3">
                              <div className="w-16 h-16 bg-slate-50 rounded-2xl flex items-center justify-center text-slate-200">
                                <Search size={32} />
                              </div>
                              <p className="font-bold">Tidak ada data yang ditemukan</p>
                            </div>
                          </td>
                        </tr>
                      ) : (
                        filteredShipments.map(shipment => (
                          <tr key={shipment.id} className="hover:bg-slate-50/50 transition-all group">
                            <td className="px-8 py-6">
                              <span className="text-sm font-extrabold text-slate-700">{shipment.pustu_name}</span>
                            </td>
                            <td className="px-8 py-6">
                              <div>
                                <p className="text-sm font-bold text-slate-800">
                                  {shipment.patients.length} Pasien
                                </p>
                                <p className="text-[10px] font-bold text-slate-400 truncate max-w-[200px] uppercase tracking-wider">
                                  {shipment.patients.map(p => p.patient_name).join(', ')}
                                </p>
                              </div>
                            </td>
                            <td className="px-8 py-6">
                              <span className="text-xs font-bold text-slate-500">{shipment.shipment_date}</span>
                            </td>
                            <td className="px-8 py-6">
                              <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                                shipment.status === 'received' 
                                  ? 'bg-emerald-100 text-emerald-700' 
                                  : shipment.status === 'rejected'
                                  ? 'bg-red-100 text-red-700'
                                  : 'bg-amber-100 text-amber-700'
                              }`}>
                                {shipment.status === 'received' ? 'Diterima' : shipment.status === 'rejected' ? 'Ditolak' : 'Menunggu'}
                              </span>
                            </td>
                            <td className="px-8 py-6">
                              <button
                                onClick={() => setSelectedShipment(shipment)}
                                className="p-3 bg-slate-50 group-hover:bg-emerald-600 group-hover:text-white text-emerald-600 rounded-2xl transition-all shadow-sm"
                              >
                                <ChevronRight size={20} />
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="reports"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
            >
              <ReportsPage user={user} />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Verification Modal */}
      <AnimatePresence>
        {selectedShipment && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedShipment(null)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-5xl bg-white rounded-[3rem] shadow-2xl overflow-hidden"
            >
              <div className="flex flex-col md:flex-row max-h-[90vh]">
                {/* Image Section */}
                <div className="w-full md:w-1/2 bg-slate-100 relative overflow-hidden group">
                  <img 
                    src={selectedShipment.photo_url} 
                    alt="Sample" 
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                  />
                  <div className="absolute top-6 left-6">
                    <span className="px-4 py-2 bg-black/40 backdrop-blur-xl text-white text-[10px] font-extrabold rounded-full uppercase tracking-widest shadow-lg">
                      Bukti Foto Sampel
                    </span>
                  </div>
                </div>

                {/* Content Section */}
                <div className="w-full md:w-1/2 p-10 overflow-y-auto bg-white">
                  <div className="flex justify-between items-start mb-8">
                    <div>
                      <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">Verifikasi Sampel</h2>
                      <p className="text-sm font-bold text-slate-400 mt-1 uppercase tracking-wider">
                        {selectedShipment.pustu_name} • {selectedShipment.shipment_date}
                      </p>
                    </div>
                    <button 
                      onClick={() => setSelectedShipment(null)}
                      className="p-3 hover:bg-slate-50 text-slate-400 hover:text-slate-900 rounded-2xl transition-all"
                    >
                      <X size={24} />
                    </button>
                  </div>

                  <div className="space-y-8">
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-extrabold text-slate-400 uppercase tracking-widest">Daftar Pasien & Sampel</h4>
                        <span className="px-3 py-1 bg-slate-50 text-slate-500 text-[10px] font-bold rounded-lg uppercase tracking-wider">
                          {selectedShipment.patients.length} Pasien
                        </span>
                      </div>

                      <div className="space-y-4">
                        {selectedShipment.patients.map((patient, idx) => (
                          <div key={idx} className="p-6 bg-slate-50/50 rounded-3xl border border-slate-100 transition-all hover:bg-white hover:shadow-lg hover:shadow-slate-100">
                            <div className="flex justify-between items-start mb-4">
                              <div>
                                <p className="font-extrabold text-slate-800 text-lg">{patient.patient_name}</p>
                                <p className="text-xs font-bold text-emerald-600 font-mono tracking-wider mt-0.5">{patient.lab_number}</p>
                              </div>
                            </div>
                            <div className="flex flex-wrap gap-2.5">
                              {patient.sample_types.map(t => (
                                <label 
                                  key={t} 
                                  className={`flex items-center gap-2.5 px-4 py-2 rounded-xl border-2 transition-all cursor-pointer ${
                                    checkedSamples[patient.id!]?.includes(t)
                                      ? 'bg-emerald-600 border-emerald-600 text-white shadow-lg shadow-emerald-600/20'
                                      : 'bg-white border-slate-200 text-slate-400 hover:border-emerald-200 hover:text-emerald-600'
                                  }`}
                                >
                                  <input
                                    type="checkbox"
                                    className="hidden"
                                    checked={checkedSamples[patient.id!]?.includes(t) || false}
                                    onChange={(e) => {
                                      const current = checkedSamples[patient.id!] || [];
                                      if (e.target.checked) {
                                        setCheckedSamples({
                                          ...checkedSamples,
                                          [patient.id!]: [...current, t]
                                        });
                                      } else {
                                        setCheckedSamples({
                                          ...checkedSamples,
                                          [patient.id!]: current.filter(item => item !== t)
                                        });
                                      }
                                    }}
                                  />
                                  {checkedSamples[patient.id!]?.includes(t) ? <CheckCircle2 size={16} /> : <div className="w-4 h-4 rounded-full border-2 border-current opacity-30" />}
                                  <span className="text-[11px] font-bold uppercase tracking-wider">{t}</span>
                                </label>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                      <div className="p-4 bg-amber-50 rounded-2xl border border-amber-100">
                        <p className="text-[10px] text-amber-700 font-bold flex items-center gap-2 uppercase tracking-wider">
                          <AlertCircle size={14} />
                          Catatan Penting
                        </p>
                        <p className="text-[10px] text-amber-600 mt-1 font-medium leading-relaxed">
                          Sampel yang tidak diceklis akan tetap berstatus <span className="font-extrabold">MENUNGGU</span> dan dipisahkan ke pengiriman baru secara otomatis.
                        </p>
                      </div>
                    </div>

                    {selectedShipment.status === 'pending' ? (
                      <div className="space-y-6 pt-8 border-t border-slate-100">
                        <div className="space-y-2">
                          <label className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest ml-1">Nama Petugas Penerima</label>
                          <input
                            type="text"
                            value={receiverName}
                            onChange={(e) => setReceiverName(e.target.value)}
                            placeholder="Masukkan nama lengkap petugas"
                            className="w-full px-5 py-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 outline-none transition-all font-bold text-slate-700"
                            required
                          />
                        </div>

                        {isRejecting ? (
                          <motion.div 
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            className="space-y-4"
                          >
                            <label className="text-[10px] font-extrabold text-red-500 uppercase tracking-widest ml-1">Alasan Penolakan</label>
                            
                            <div className="flex flex-wrap gap-2 mb-2">
                              {['Sampel bocor', 'Data tidak sesuai', 'Volume kurang'].map(reason => (
                                <button
                                  key={reason}
                                  onClick={() => setRejectionReason(reason)}
                                  className={`px-4 py-2 rounded-xl text-[10px] font-bold transition-all border-2 ${
                                    rejectionReason === reason 
                                      ? 'bg-red-600 border-red-600 text-white shadow-lg shadow-red-600/20' 
                                      : 'bg-white border-red-100 text-red-600 hover:bg-red-50'
                                  }`}
                                >
                                  {reason}
                                </button>
                              ))}
                            </div>

                            <textarea
                              value={rejectionReason}
                              onChange={(e) => setRejectionReason(e.target.value)}
                              placeholder="Masukkan alasan penolakan secara detail..."
                              className="w-full px-5 py-4 bg-red-50/50 border border-red-100 rounded-2xl focus:ring-4 focus:ring-red-500/10 focus:border-red-500 outline-none text-sm min-h-[100px] font-medium text-red-700"
                              required
                            />
                            <div className="flex gap-3">
                              <button
                                onClick={(e) => handleVerify(e, 'rejected')}
                                disabled={verifying || !rejectionReason}
                                className="flex-1 bg-red-600 hover:bg-red-500 text-white font-bold py-4 rounded-2xl transition-all shadow-lg shadow-red-600/20 flex items-center justify-center gap-2 disabled:opacity-50"
                              >
                                {verifying ? <Loader2 className="animate-spin" size={20} /> : 'Konfirmasi Penolakan'}
                              </button>
                              <button
                                onClick={() => {
                                  setIsRejecting(false);
                                  setRejectionReason('');
                                }}
                                className="px-8 py-4 bg-slate-100 text-slate-600 font-bold rounded-2xl hover:bg-slate-200 transition-all"
                              >
                                Batal
                              </button>
                            </div>
                          </motion.div>
                        ) : (
                          <div className="flex flex-col gap-4">
                            <button
                              onClick={(e) => handleVerify(e, 'received')}
                              disabled={verifying || !receiverName}
                              className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-5 rounded-[1.5rem] transition-all shadow-xl shadow-emerald-600/20 flex items-center justify-center gap-3 disabled:opacity-50 disabled:shadow-none"
                            >
                              {verifying ? <Loader2 className="animate-spin" size={24} /> : (
                                <>
                                  <CheckCircle2 size={24} />
                                  <span className="text-lg">Terima Sampel Terpilih</span>
                                </>
                              )}
                            </button>
                            
                            <button
                              onClick={() => setIsRejecting(true)}
                              disabled={verifying}
                              className="w-full bg-white border-2 border-red-100 text-red-600 font-bold py-4 rounded-[1.5rem] hover:bg-red-50 transition-all flex items-center justify-center gap-2"
                            >
                              <AlertCircle size={20} />
                              Tolak Seluruh Pengiriman
                            </button>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="pt-8 border-t border-slate-100">
                        <div className={`p-6 rounded-3xl flex items-center gap-4 ${
                          selectedShipment.status === 'received' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
                        }`}>
                          <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${
                            selectedShipment.status === 'received' ? 'bg-emerald-100' : 'bg-red-100'
                          }`}>
                            {selectedShipment.status === 'received' ? <CheckCircle2 size={24} /> : <AlertCircle size={24} />}
                          </div>
                          <div>
                            <p className="text-xs font-extrabold uppercase tracking-widest opacity-60">Status Pengiriman</p>
                            <p className="text-lg font-extrabold">
                              {selectedShipment.status === 'received' ? 'Sudah Diterima' : 'Sudah Ditolak'}
                            </p>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const savedUser = localStorage.getItem('labtrack_user');
    if (savedUser) {
      setUser(JSON.parse(savedUser));
    }
    setLoading(false);
  }, []);

  const handleLogin = (userData: User) => {
    setUser(userData);
    localStorage.setItem('labtrack_user', JSON.stringify(userData));
  };

  const handleLogout = () => {
    setUser(null);
    localStorage.removeItem('labtrack_user');
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8F9FA]">
        <Loader2 className="animate-spin text-emerald-600" size={40} />
      </div>
    );
  }

  if (!user) {
    return <LoginPage onLogin={handleLogin} />;
  }

  return user.role === 'lab' ? (
    <LabDashboard user={user} onLogout={handleLogout} />
  ) : (
    <PustuDashboard user={user} onLogout={handleLogout} />
  );
}
