import React, { useState, useRef, useEffect, useMemo } from "react";
import { createRoot } from "react-dom/client";
import { GoogleGenAI } from "@google/genai";

// --- Types ---
type Role = 'admin' | 'warden' | 'student';

interface User {
  id: string;
  username: string;
  name: string;
  role: Role;
  assignedBlock?: string; // For warden
  roomId?: string; // For student
  studentId?: string; // Specific ID for students (e.g., STU123)
}

interface Room {
  id: string;
  type: string;
  status: 'Occupied' | 'Vacant' | 'Maintenance';
  resident: string;
  fees: 'Paid' | 'Pending' | '-';
  phone: string;
  emergency: string;
  email: string;
  studentId?: string; // Link to a student user
}

interface Issue {
  id: number;
  title: string;
  status: 'Open' | 'In Progress' | 'Resolved';
  date: string;
  studentId?: string;
  description?: string;
  category?: string;
  priority?: 'High' | 'Medium' | 'Low';
}

interface Notice {
  id: number;
  title: string;
  content: string;
  date: string;
  author: string;
}

// --- Mock Initial Data ---
const INITIAL_USERS: User[] = [
  { id: 'u1', username: 'admin', name: 'Super Admin', role: 'admin' },
  { id: 'u2', username: 'warden', name: 'John Warden', role: 'warden', assignedBlock: 'Block A' },
  { id: 'u3', username: 'alice', name: 'Alice Johnson', role: 'student', roomId: '101', studentId: 'STU101' },
  { id: 'u4', username: 'bob', name: 'Bob Smith', role: 'student', roomId: '102', studentId: 'STU102' },
];

const INITIAL_ROOMS: Room[] = [
  { id: '101', type: 'Single', status: 'Occupied', resident: 'Alice Johnson', fees: 'Paid', phone: '+1 (555) 123-4567', emergency: 'Mrs. Johnson: +1 (555) 987-6543', email: 'alice.j@uni.edu', studentId: 'u3' },
  { id: '102', type: 'Double', status: 'Occupied', resident: 'Bob Smith', fees: 'Pending', phone: '+1 (555) 234-5678', emergency: 'Mr. Smith: +1 (555) 876-5432', email: 'bob.s@uni.edu', studentId: 'u4' },
  { id: '103', type: 'Single', status: 'Vacant', resident: '-', fees: '-', phone: '-', emergency: '-', email: '-' },
  { id: '104', type: 'Double', status: 'Maintenance', resident: '-', fees: '-', phone: '-', emergency: '-', email: '-' },
  { id: '201', type: 'Suite', status: 'Occupied', resident: 'David Lee', fees: 'Paid', phone: '+1 (555) 345-6789', emergency: 'Ms. Lee: +1 (555) 765-4321', email: 'david.l@uni.edu' },
  { id: '202', type: 'Single', status: 'Vacant', resident: '-', fees: '-', phone: '-', emergency: '-', email: '-' },
];

const INITIAL_ISSUES: Issue[] = [
  { id: 1, title: "Wifi Down 2nd Floor", status: "Open", date: "2023-10-25", description: "Signal is very weak near room 205", studentId: 'u3', category: 'Internet', priority: 'High' },
  { id: 2, title: "Leaking Tap Room 104", status: "In Progress", date: "2023-10-24", description: "Water dripping constantly", category: 'Plumbing', priority: 'Medium' },
  { id: 3, title: "Broken Study Table", status: "Open", date: "2023-10-26", description: "One leg is broken", studentId: 'u4', category: 'Furniture', priority: 'Low' },
];

const INITIAL_NOTICES: Notice[] = [
  { id: 1, title: "Welcome to New Semester", content: "Classes begin on Monday. Please clear your dues.", date: "2023-09-01", author: "Admin" },
];

const API_KEY = process.env.API_KEY;

// --- Components ---

// Login Screen
const Login = ({ onLogin, users }: { onLogin: (role: Role, user: User) => void, users: User[] }) => {
  const [input, setInput] = useState("");
  
  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanInput = input.trim().toLowerCase();
    // Allow login by username OR studentId (case-insensitive)
    const user = users.find(u => 
      u.username.toLowerCase() === cleanInput || 
      (u.studentId && u.studentId.toLowerCase() === cleanInput)
    );

    if (user) {
      onLogin(user.role, user);
    } else {
      alert("User not found. Try 'admin', 'warden', or a valid Student ID (e.g., STU101).");
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 p-4">
      <div className="bg-slate-900 p-8 rounded-2xl border border-slate-800 shadow-2xl max-w-md w-full">
        <div className="text-center mb-8">
           <div className="w-12 h-12 bg-indigo-600 rounded-xl mx-auto flex items-center justify-center mb-4 shadow-lg shadow-indigo-500/30">
                <svg className="w-7 h-7 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                </svg>
           </div>
           <h1 className="text-2xl font-bold text-white tracking-tight">HostelHub</h1>
           <p className="text-slate-400 mt-2">Login to access your portal</p>
        </div>
        
        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-500 uppercase mb-2">Username / Student ID</label>
            <input 
              type="text" 
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Enter username or Student ID"
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-3 text-slate-200 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all"
            />
             <p className="text-xs text-slate-600 mt-2">Hint: Use 'admin', 'warden', or Student IDs (e.g. STU101)</p>
          </div>
          <button type="submit" className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-semibold py-3 rounded-xl transition-all shadow-lg hover:shadow-indigo-500/25">
            Access Portal
          </button>
        </form>
      </div>
    </div>
  );
};

// Sidebar
const Sidebar = ({ role, activeTab, setActiveTab, onLogout, user }: any) => {
  const getMenuItems = () => {
    switch(role) {
      case 'admin':
        return [
          { id: 'dashboard', label: 'Overview', icon: 'M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z' },
          { id: 'wardens', label: 'Manage Wardens', icon: 'M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z' },
          { id: 'notices', label: 'Announcements', icon: 'M11 5.882V19.24a1.76 1.76 0 01-3.417.592l-2.147-6.15M18 13a3 3 0 100-6M5.436 13.683A4.001 4.001 0 017 6h1.832c4.1 0 7.625-1.234 9.168-3v14c-1.543-1.766-5.067-3-9.168-3H7a3.988 3.988 0 01-1.564-.317z' },
          { id: 'ai-warden', label: 'AI Analytics', icon: 'M13 10V3L4 14h7v7l9-11h-7z' },
        ];
      case 'warden':
        return [
          { id: 'dashboard', label: 'Dashboard', icon: 'M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z' },
          { id: 'admissions', label: 'New Admission', icon: 'M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z' },
          { id: 'rooms', label: 'Rooms', icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6' },
          { id: 'ai-warden', label: 'AI Assistant', icon: 'M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z' },
        ];
      case 'student':
        return [
          { id: 'profile', label: 'My Profile', icon: 'M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z' },
          { id: 'complaints', label: 'Complaints', icon: 'M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636' },
        ];
      default: return [];
    }
  };

  const themeColor = role === 'admin' ? 'indigo' : role === 'warden' ? 'blue' : 'emerald';

  return (
    <div className="w-64 bg-slate-900 border-r border-slate-800 flex flex-col h-full flex-shrink-0">
      <div className="p-6 border-b border-slate-800">
        <div className="flex items-center gap-3">
            <div className={`w-8 h-8 bg-${themeColor}-600 rounded-lg flex items-center justify-center`}>
                <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                </svg>
            </div>
            <h1 className="font-bold text-xl text-white tracking-tight">HostelHub</h1>
        </div>
        <div className={`mt-2 inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-${themeColor}-900/50 text-${themeColor}-200 capitalize`}>
          {role} Portal
        </div>
      </div>
      
      <nav className="flex-1 p-4 space-y-2 overflow-y-auto">
        {getMenuItems().map(item => (
          <button
            key={item.id}
            onClick={() => setActiveTab(item.id)}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${
              activeTab === item.id 
                ? `bg-${themeColor}-600 text-white shadow-lg shadow-${themeColor}-900/50` 
                : 'text-slate-400 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={item.icon} />
            </svg>
            <span className="font-medium text-sm">{item.label}</span>
          </button>
        ))}
      </nav>

      <div className="p-4 border-t border-slate-800">
        <div className="flex items-center gap-3 px-2 mb-4">
            <div className={`w-8 h-8 rounded-full bg-${themeColor}-500/20 text-${themeColor}-500 flex items-center justify-center text-sm font-bold`}>
              {user.name.charAt(0)}
            </div>
            <div className="overflow-hidden">
                <p className="text-sm font-medium text-slate-200 truncate">{user.name}</p>
                <p className="text-xs text-slate-500 truncate">{role === 'student' ? user.studentId : user.assignedBlock || 'Super User'}</p>
            </div>
        </div>
        <button 
          onClick={onLogout}
          className="w-full flex items-center justify-center gap-2 px-4 py-2 border border-slate-700 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors text-sm"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" /></svg>
          Logout
        </button>
      </div>
    </div>
  );
};

// --- Shared Components ---

const StatCard = ({ label, value, icon, color }: any) => (
    <div className="bg-slate-800 p-6 rounded-2xl border border-slate-700">
        <div className="flex justify-between items-start mb-4">
            <div className={`p-2 bg-${color}-500/10 rounded-lg`}>
                <svg className={`w-6 h-6 text-${color}-500`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={icon} /></svg>
            </div>
            <span className={`text-xs font-semibold bg-${color}-500/10 text-${color}-500 px-2 py-1 rounded-full`}>Active</span>
        </div>
        <p className="text-slate-400 text-sm">{label}</p>
        <h3 className="text-3xl font-bold text-white mt-1">{value}</h3>
    </div>
);

// --- Admin Components ---

const AdminDashboard = ({ rooms, issues, notices, users }: any) => {
    const [sendingReminders, setSendingReminders] = useState(false);
    const [reminderStatus, setReminderStatus] = useState<string | null>(null);

    const pendingFeesCount = rooms.filter((r: Room) => r.fees === 'Pending').length;

    const handleSendReminders = () => {
        if (pendingFeesCount === 0) {
            alert("No students with pending fees.");
            return;
        }

        setSendingReminders(true);
        setReminderStatus(null);
        
        // Simulate API call to send emails
        setTimeout(() => {
            setSendingReminders(false);
            setReminderStatus(`Successfully sent reminder emails to ${pendingFeesCount} students.`);
            setTimeout(() => setReminderStatus(null), 5000);
        }, 2000);
    };

    return (
        <div className="p-8 space-y-8 animate-fade-in">
             <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <StatCard label="Total Residents" value={rooms.filter((r: Room) => r.status === 'Occupied').length} color="indigo" icon="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                <StatCard label="Pending Maintenance" value={issues.filter((i: Issue) => i.status !== 'Resolved').length} color="orange" icon="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                <StatCard label="Active Wardens" value={users.filter((u: User) => u.role === 'warden').length} color="emerald" icon="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
             </div>

             <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* Announcements Card */}
                <div className="bg-slate-800 rounded-xl border border-slate-700 p-6">
                    <h3 className="text-lg font-bold text-white mb-4">Recent Announcements</h3>
                    <div className="space-y-4">
                        {notices.map((notice: Notice) => (
                            <div key={notice.id} className="p-4 bg-slate-900/50 rounded-lg border border-slate-700/50">
                                <div className="flex justify-between items-start mb-2">
                                    <h4 className="font-semibold text-indigo-300">{notice.title}</h4>
                                    <span className="text-xs text-slate-500">{notice.date}</span>
                                </div>
                                <p className="text-sm text-slate-300">{notice.content}</p>
                                <p className="text-xs text-slate-500 mt-2 text-right">- {notice.author}</p>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Financial Control Card */}
                <div className="bg-slate-800 rounded-xl border border-slate-700 p-6">
                    <h3 className="text-lg font-bold text-white mb-4">Financial Control</h3>
                    <div className="bg-slate-900/50 p-6 rounded-xl border border-slate-700/50 flex flex-col items-center justify-center text-center">
                        <div className="w-16 h-16 bg-orange-500/10 rounded-full flex items-center justify-center mb-4">
                            <svg className="w-8 h-8 text-orange-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                        </div>
                        <h4 className="text-2xl font-bold text-white mb-1">{pendingFeesCount} Students</h4>
                        <p className="text-slate-400 text-sm mb-6">Have pending hostel fees</p>
                        
                        <button 
                            onClick={handleSendReminders}
                            disabled={sendingReminders || pendingFeesCount === 0}
                            className={`w-full py-3 rounded-lg font-medium transition-all flex items-center justify-center gap-2 ${
                                sendingReminders 
                                ? 'bg-slate-700 text-slate-400 cursor-wait' 
                                : 'bg-indigo-600 hover:bg-indigo-500 text-white hover:shadow-lg hover:shadow-indigo-500/20'
                            }`}
                        >
                            {sendingReminders ? (
                                <>
                                    <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                    </svg>
                                    Sending...
                                </>
                            ) : (
                                <>
                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>
                                    Send Automated Reminders
                                </>
                            )}
                        </button>
                        {reminderStatus && (
                            <p className="mt-4 text-emerald-400 text-sm animate-fade-in flex items-center gap-1">
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                                {reminderStatus}
                            </p>
                        )}
                    </div>
                </div>
             </div>
        </div>
    );
};

const ManageWardens = ({ users, setUsers }: { users: User[], setUsers: React.Dispatch<React.SetStateAction<User[]>> }) => {
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [formData, setFormData] = useState({ name: '', username: '', assignedBlock: '' });

    const wardens = users.filter((u: User) => u.role === 'warden');

    const handleOpenModal = (warden?: User) => {
        if (warden) {
            setEditingId(warden.id);
            setFormData({ name: warden.name, username: warden.username, assignedBlock: warden.assignedBlock || '' });
        } else {
            setEditingId(null);
            setFormData({ name: '', username: '', assignedBlock: '' });
        }
        setIsModalOpen(true);
    };

    const handleSave = (e: React.FormEvent) => {
        e.preventDefault();
        if (editingId) {
            // Edit
            setUsers(prev => prev.map(u => u.id === editingId ? { ...u, ...formData } : u));
        } else {
            // Add
            const newWarden: User = {
                id: Date.now().toString(),
                role: 'warden',
                ...formData
            };
            setUsers(prev => [...prev, newWarden]);
        }
        setIsModalOpen(false);
    };

    const handleDelete = (id: string) => {
        if (window.confirm('Are you sure you want to remove this warden?')) {
            setUsers(prev => prev.filter(u => u.id !== id));
        }
    };

    return (
        <div className="p-8 animate-fade-in relative">
            <div className="flex justify-between items-center mb-6">
                <h2 className="text-2xl font-bold text-white">Warden Management</h2>
                <button 
                    onClick={() => handleOpenModal()}
                    className="bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
                >
                    + Add Warden
                </button>
            </div>
            
            <div className="bg-slate-800 rounded-xl border border-slate-700 overflow-hidden">
                <table className="w-full text-left text-sm">
                    <thead className="bg-slate-900 text-slate-400 border-b border-slate-700">
                        <tr>
                            <th className="p-4 font-medium">Name</th>
                            <th className="p-4 font-medium">Username</th>
                            <th className="p-4 font-medium">Assigned Block</th>
                            <th className="p-4 font-medium">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-700">
                        {wardens.length === 0 ? (
                            <tr>
                                <td colSpan={4} className="p-8 text-center text-slate-500">No wardens found. Add one to get started.</td>
                            </tr>
                        ) : (
                            wardens.map((w: User) => (
                                <tr key={w.id} className="hover:bg-slate-700/30">
                                    <td className="p-4 text-white font-medium">{w.name}</td>
                                    <td className="p-4 text-slate-400">{w.username}</td>
                                    <td className="p-4 text-slate-300">{w.assignedBlock}</td>
                                    <td className="p-4">
                                        <button 
                                            onClick={() => handleOpenModal(w)}
                                            className="text-indigo-400 hover:text-indigo-300 mr-3 transition-colors"
                                        >
                                            Edit
                                        </button>
                                        <button 
                                            onClick={() => handleDelete(w.id)}
                                            className="text-red-400 hover:text-red-300 transition-colors"
                                        >
                                            Remove
                                        </button>
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>

            {/* Add/Edit Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in" onClick={() => setIsModalOpen(false)}>
                    <div className="bg-slate-800 rounded-2xl border border-slate-700 shadow-2xl max-w-md w-full p-6" onClick={e => e.stopPropagation()}>
                        <h3 className="text-xl font-bold text-white mb-6">
                            {editingId ? 'Edit Warden' : 'Add New Warden'}
                        </h3>
                        <form onSubmit={handleSave} className="space-y-4">
                            <div>
                                <label className="block text-xs font-semibold text-slate-500 uppercase mb-2">Full Name</label>
                                <input 
                                    type="text" 
                                    required
                                    value={formData.name}
                                    onChange={e => setFormData({...formData, name: e.target.value})}
                                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2.5 text-slate-200 focus:outline-none focus:border-indigo-500"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-500 uppercase mb-2">Username (for Login)</label>
                                <input 
                                    type="text" 
                                    required
                                    value={formData.username}
                                    onChange={e => setFormData({...formData, username: e.target.value})}
                                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2.5 text-slate-200 focus:outline-none focus:border-indigo-500"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-500 uppercase mb-2">Assigned Block</label>
                                <input 
                                    type="text" 
                                    required
                                    placeholder="e.g. Block A, Building 1"
                                    value={formData.assignedBlock}
                                    onChange={e => setFormData({...formData, assignedBlock: e.target.value})}
                                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2.5 text-slate-200 focus:outline-none focus:border-indigo-500"
                                />
                            </div>
                            <div className="flex gap-3 mt-6 pt-2">
                                <button 
                                    type="button" 
                                    onClick={() => setIsModalOpen(false)}
                                    className="flex-1 bg-slate-700 hover:bg-slate-600 text-slate-200 py-2.5 rounded-lg font-medium transition-colors"
                                >
                                    Cancel
                                </button>
                                <button 
                                    type="submit" 
                                    className="flex-1 bg-indigo-600 hover:bg-indigo-500 text-white py-2.5 rounded-lg font-medium transition-colors"
                                >
                                    {editingId ? 'Save Changes' : 'Create Account'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    )
}

// --- Warden Components ---

const WardenDashboard = ({ rooms, issues, issuesUpdater, users }: any) => {
    const handleResolve = (id: number) => {
        issuesUpdater((prev: Issue[]) => prev.map((i: Issue) => i.id === id ? {...i, status: 'Resolved'} : i));
    };

    const residents = rooms.filter((r: Room) => r.status === 'Occupied');

    return (
        <div className="p-8 space-y-8 animate-fade-in">
             <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                 <StatCard label="My Block Occupancy" value={rooms.filter((r: Room) => r.status === 'Occupied').length + '/' + rooms.length} color="blue" icon="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                 <StatCard label="Issues Open" value={issues.filter((i: Issue) => i.status === 'Open').length} color="red" icon="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
             </div>

             <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
                 {/* Complaints Section */}
                 <div>
                    <h3 className="text-lg font-bold text-white mb-4">Complaint Board</h3>
                    <div className="bg-slate-800 rounded-xl border border-slate-700 overflow-hidden max-h-[500px] overflow-y-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-slate-900 text-slate-400 border-b border-slate-700 sticky top-0">
                                <tr>
                                    <th className="p-4 font-medium">Issue</th>
                                    <th className="p-4 font-medium">Description</th>
                                    <th className="p-4 font-medium">Priority</th>
                                    <th className="p-4 font-medium">Status</th>
                                    <th className="p-4 font-medium">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-700">
                                {issues.length === 0 ? (
                                     <tr><td colSpan={5} className="p-8 text-center text-slate-500">No active complaints.</td></tr>
                                ) : (
                                    issues.map((issue: Issue) => (
                                        <tr key={issue.id} className="hover:bg-slate-700/30">
                                            <td className="p-4 text-white">
                                                <div>{issue.title}</div>
                                                <div className="text-xs text-slate-500">{issue.category || 'General'}</div>
                                            </td>
                                            <td className="p-4 text-slate-400 truncate max-w-[150px]">{issue.description}</td>
                                            <td className="p-4">
                                                <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                                                    issue.priority === 'High' ? 'bg-red-500/20 text-red-400' :
                                                    issue.priority === 'Medium' ? 'bg-orange-500/20 text-orange-400' :
                                                    'bg-blue-500/20 text-blue-400'
                                                }`}>
                                                    {issue.priority || 'Medium'}
                                                </span>
                                            </td>
                                            <td className="p-4">
                                                <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                                                    issue.status === 'Open' ? 'bg-red-500/10 text-red-400' : 
                                                    issue.status === 'In Progress' ? 'bg-orange-500/10 text-orange-400' :
                                                    'bg-emerald-500/10 text-emerald-400'
                                                }`}>{issue.status}</span>
                                            </td>
                                            <td className="p-4">
                                                {issue.status !== 'Resolved' && (
                                                    <button 
                                                        onClick={() => handleResolve(issue.id)}
                                                        className="text-xs bg-emerald-600 hover:bg-emerald-500 text-white px-3 py-1.5 rounded transition-colors"
                                                    >
                                                        Done
                                                    </button>
                                                )}
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                 </div>

                 {/* Residents List Section */}
                 <div>
                    <h3 className="text-lg font-bold text-white mb-4">Resident List</h3>
                    <div className="bg-slate-800 rounded-xl border border-slate-700 overflow-hidden max-h-[500px] overflow-y-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-slate-900 text-slate-400 border-b border-slate-700 sticky top-0">
                                <tr>
                                    <th className="p-4 font-medium">Room</th>
                                    <th className="p-4 font-medium">Student Name</th>
                                    <th className="p-4 font-medium">Contact</th>
                                    <th className="p-4 font-medium">Fee Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-700">
                                {residents.length === 0 ? (
                                    <tr><td colSpan={4} className="p-8 text-center text-slate-500">No residents in this block.</td></tr>
                                ) : (
                                    residents.map((room: Room) => (
                                        <tr key={room.id} className="hover:bg-slate-700/30">
                                            <td className="p-4 text-white font-bold">{room.id}</td>
                                            <td className="p-4">
                                                <div className="text-white font-medium">{room.resident}</div>
                                                <div className="text-xs text-slate-500">{room.studentId ? 'ID: ' + users.find((u: User) => u.id === room.studentId)?.studentId : 'ID: N/A'}</div>
                                            </td>
                                            <td className="p-4 text-slate-400 text-xs">
                                                <div>{room.phone}</div>
                                                <div className="truncate max-w-[120px]">{room.email}</div>
                                            </td>
                                            <td className="p-4">
                                                <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                                                    room.fees === 'Paid' ? 'bg-emerald-500/10 text-emerald-400' : 
                                                    room.fees === 'Pending' ? 'bg-orange-500/10 text-orange-400' :
                                                    'bg-slate-500/10 text-slate-400'
                                                }`}>
                                                    {room.fees}
                                                </span>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                 </div>
             </div>
        </div>
    );
};

const StudentAdmission = ({ rooms, setRooms, setUsers }: { rooms: Room[], setRooms: React.Dispatch<React.SetStateAction<Room[]>>, setUsers: React.Dispatch<React.SetStateAction<User[]>> }) => {
    const [name, setName] = useState("");
    const [studentId, setStudentId] = useState("");
    const [selectedRoomId, setSelectedRoomId] = useState("");
    const [successMsg, setSuccessMsg] = useState("");

    const vacantRooms = rooms.filter(r => r.status === 'Vacant');

    const handleAdmission = (e: React.FormEvent) => {
        e.preventDefault();
        
        // 1. Create User
        const newUser: User = {
            id: 'u' + Date.now(),
            username: studentId, // Student ID used as username for login
            name: name,
            role: 'student',
            roomId: selectedRoomId,
            studentId: studentId
        };
        setUsers(prev => [...prev, newUser]);

        // 2. Update Room
        setRooms(prev => prev.map(r => r.id === selectedRoomId ? {
            ...r,
            status: 'Occupied',
            resident: name,
            studentId: newUser.id,
            fees: 'Pending',
            // Default contact info for now
            phone: '-',
            emergency: '-',
            email: `${studentId.toLowerCase()}@uni.edu`
        } : r));

        setSuccessMsg(`Student ${name} (${studentId}) admitted to Room ${selectedRoomId} successfully!`);
        setName("");
        setStudentId("");
        setSelectedRoomId("");
        
        setTimeout(() => setSuccessMsg(""), 5000);
    };

    return (
        <div className="p-8 animate-fade-in max-w-2xl mx-auto">
            <h2 className="text-2xl font-bold text-white mb-6">New Student Admission</h2>
            
            {successMsg && (
                <div className="bg-emerald-500/10 border border-emerald-500 text-emerald-400 p-4 rounded-xl mb-6 flex items-center gap-3">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                    {successMsg}
                </div>
            )}

            <div className="bg-slate-800 p-8 rounded-2xl border border-slate-700 shadow-xl">
                <form onSubmit={handleAdmission} className="space-y-6">
                    <div>
                        <label className="block text-sm font-semibold text-slate-400 mb-2">Student Name</label>
                        <input 
                            required
                            type="text" 
                            value={name}
                            onChange={e => setName(e.target.value)}
                            placeholder="e.g. John Doe"
                            className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-slate-200 focus:outline-none focus:border-blue-500"
                        />
                    </div>
                    
                    <div>
                        <label className="block text-sm font-semibold text-slate-400 mb-2">Student ID (Login ID)</label>
                        <input 
                            required
                            type="text" 
                            value={studentId}
                            onChange={e => setStudentId(e.target.value.toUpperCase())}
                            placeholder="e.g. STU2024001"
                            className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-slate-200 focus:outline-none focus:border-blue-500"
                        />
                         <p className="text-xs text-slate-500 mt-2">This ID will be used for the student to login.</p>
                    </div>

                    <div>
                        <label className="block text-sm font-semibold text-slate-400 mb-2">Assign Room</label>
                        <select 
                            required
                            value={selectedRoomId}
                            onChange={e => setSelectedRoomId(e.target.value)}
                            className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-slate-200 focus:outline-none focus:border-blue-500"
                        >
                            <option value="">-- Select a Vacant Room --</option>
                            {vacantRooms.map(room => (
                                <option key={room.id} value={room.id}>
                                    Room {room.id} ({room.type})
                                </option>
                            ))}
                        </select>
                         {vacantRooms.length === 0 && <p className="text-xs text-red-400 mt-2">No vacant rooms available.</p>}
                    </div>

                    <div className="pt-4">
                        <button 
                            type="submit" 
                            disabled={vacantRooms.length === 0}
                            className={`w-full font-semibold py-3 rounded-xl transition-all shadow-lg ${
                                vacantRooms.length === 0 
                                ? 'bg-slate-700 text-slate-500 cursor-not-allowed' 
                                : 'bg-blue-600 hover:bg-blue-500 text-white hover:shadow-blue-500/25'
                            }`}
                        >
                            Admit Student
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

const RoomGrid = ({ rooms }: { rooms: Room[] }) => {
    const [selectedRoom, setSelectedRoom] = useState<Room | null>(null);

    return (
        <div className="p-8 h-full overflow-y-auto animate-fade-in relative">
            <h2 className="text-2xl font-bold text-white mb-6">Room Status</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {rooms.map(room => (
                    <div key={room.id} className="bg-slate-800 border border-slate-700 rounded-xl p-5 hover:border-slate-600 transition-colors">
                        <div className="flex justify-between items-start mb-3">
                            <div>
                                <h3 className="text-lg font-bold text-white">Room {room.id}</h3>
                                <p className="text-xs text-slate-400">{room.type}</p>
                            </div>
                            <span className={`text-xs px-2 py-1 rounded-md font-medium ${
                                room.status === 'Occupied' ? 'bg-emerald-500/10 text-emerald-400' :
                                room.status === 'Vacant' ? 'bg-slate-600/20 text-slate-400' :
                                'bg-red-500/10 text-red-400'
                            }`}>
                                {room.status}
                            </span>
                        </div>
                        <div className="space-y-2 mt-4">
                             <div className="flex justify-between text-sm">
                                <span className="text-slate-500">Resident:</span>
                                <span className="text-slate-300 truncate max-w-[150px]">{room.resident}</span>
                            </div>
                        </div>
                        <button 
                            onClick={() => setSelectedRoom(room)}
                            className="w-full mt-4 text-xs bg-slate-700 hover:bg-slate-600 text-white py-2 rounded transition-colors"
                        >
                            View Details
                        </button>
                    </div>
                ))}
            </div>

            {selectedRoom && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={() => setSelectedRoom(null)}>
                    <div className="bg-slate-800 rounded-2xl border border-slate-700 shadow-2xl max-w-lg w-full p-6" onClick={e => e.stopPropagation()}>
                        <div className="flex justify-between items-center mb-6">
                            <h3 className="text-xl font-bold text-white">Room {selectedRoom.id}</h3>
                            <button onClick={() => setSelectedRoom(null)} className="text-slate-400 hover:text-white">✕</button>
                        </div>
                        <div className="space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div><label className="text-xs text-slate-500 block">Type</label><span className="text-white">{selectedRoom.type}</span></div>
                                <div><label className="text-xs text-slate-500 block">Status</label><span className="text-white">{selectedRoom.status}</span></div>
                            </div>
                            <div className="bg-slate-900/50 p-4 rounded-xl">
                                <h4 className="text-sm font-semibold text-blue-400 mb-2">Resident Details</h4>
                                <p className="text-white mb-1">{selectedRoom.resident}</p>
                                <p className="text-sm text-slate-400 flex items-center gap-2">📞 {selectedRoom.phone}</p>
                                <p className="text-sm text-slate-400 flex items-center gap-2">✉️ {selectedRoom.email}</p>
                            </div>
                             <div className="bg-slate-900/50 p-4 rounded-xl">
                                <h4 className="text-sm font-semibold text-red-400 mb-2">Emergency Contact</h4>
                                <p className="text-sm text-slate-300">{selectedRoom.emergency}</p>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}

// --- Student Components ---

const StudentProfile = ({ user, rooms, setRooms, notices }: any) => {
    const myRoom = rooms.find((r: Room) => r.id === user.roomId);
    const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
    const [paymentStep, setPaymentStep] = useState<'form' | 'processing' | 'success'>('form');

    const handlePayClick = () => {
        setIsPaymentModalOpen(true);
        setPaymentStep('form');
    };

    const handlePaymentSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setPaymentStep('processing');
        
        // Mock payment processing
        setTimeout(() => {
            if (myRoom) {
                setRooms((prev: Room[]) => prev.map((r: Room) => 
                    r.id === myRoom.id ? { ...r, fees: 'Paid' } : r
                ));
            }
            setPaymentStep('success');
            
            // Close modal after delay
            setTimeout(() => {
                setIsPaymentModalOpen(false);
            }, 3000);
        }, 2000);
    };

    return (
        <div className="p-8 space-y-6 animate-fade-in relative">
             <div className="bg-gradient-to-r from-emerald-600 to-teal-600 rounded-2xl p-6 shadow-lg">
                <div className="flex items-center gap-4">
                    <div className="w-16 h-16 bg-white/20 rounded-full flex items-center justify-center text-2xl font-bold text-white backdrop-blur-sm">
                        {user.name.charAt(0)}
                    </div>
                    <div>
                        <h2 className="text-2xl font-bold text-white">{user.name}</h2>
                        <div className="flex items-center gap-3 mt-1 text-emerald-100">
                             <span>Student</span>
                             <span>•</span>
                             <span>ID: {user.studentId || 'N/A'}</span>
                             <span>•</span>
                             <span>Room {user.roomId}</span>
                        </div>
                    </div>
                </div>
             </div>

             <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                 {/* Room Details */}
                 <div className="bg-slate-800 p-6 rounded-2xl border border-slate-700">
                    <h3 className="text-lg font-bold text-white mb-4">My Room</h3>
                    {myRoom ? (
                        <div className="space-y-3">
                            <div className="flex justify-between p-3 bg-slate-900/50 rounded-lg">
                                <span className="text-slate-400">Room Number</span>
                                <span className="text-white font-medium">{myRoom.id}</span>
                            </div>
                            <div className="flex justify-between p-3 bg-slate-900/50 rounded-lg">
                                <span className="text-slate-400">Type</span>
                                <span className="text-white font-medium">{myRoom.type}</span>
                            </div>
                            <div className="flex justify-between p-3 bg-slate-900/50 rounded-lg">
                                <span className="text-slate-400">Fee Status</span>
                                <span className={`font-bold ${myRoom.fees === 'Paid' ? 'text-emerald-400' : 'text-orange-400'}`}>
                                    {myRoom.fees}
                                </span>
                            </div>
                            {myRoom.fees === 'Pending' && (
                                <button 
                                    onClick={handlePayClick}
                                    className="w-full mt-4 bg-emerald-600 hover:bg-emerald-500 text-white py-3 rounded-lg font-medium transition-colors shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-2"
                                >
                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" /></svg>
                                    Pay Fees Now
                                </button>
                            )}
                        </div>
                    ) : (
                        <p className="text-slate-500">No room assigned.</p>
                    )}
                 </div>

                 {/* Notices */}
                 <div className="bg-slate-800 p-6 rounded-2xl border border-slate-700">
                    <h3 className="text-lg font-bold text-white mb-4">Notice Board</h3>
                    <div className="space-y-3 max-h-64 overflow-y-auto">
                        {notices.map((n: Notice) => (
                            <div key={n.id} className="p-3 bg-slate-700/30 rounded-lg border-l-4 border-emerald-500">
                                <h4 className="text-sm font-semibold text-white">{n.title}</h4>
                                <p className="text-xs text-slate-400 mt-1">{n.content}</p>
                                <p className="text-[10px] text-slate-500 mt-2">{n.date}</p>
                            </div>
                        ))}
                    </div>
                 </div>
             </div>

             {/* Payment Modal */}
             {isPaymentModalOpen && (
                 <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in" onClick={() => paymentStep === 'form' && setIsPaymentModalOpen(false)}>
                     <div className="bg-slate-800 rounded-2xl border border-slate-700 shadow-2xl max-w-md w-full overflow-hidden" onClick={e => e.stopPropagation()}>
                        
                        {/* Header */}
                        <div className="bg-slate-900 px-6 py-4 border-b border-slate-700 flex justify-between items-center">
                            <h3 className="text-lg font-bold text-white">Secure Payment</h3>
                            {paymentStep === 'form' && (
                                <button onClick={() => setIsPaymentModalOpen(false)} className="text-slate-400 hover:text-white transition-colors">✕</button>
                            )}
                        </div>

                        {/* Content */}
                        <div className="p-6">
                            {paymentStep === 'form' && (
                                <form onSubmit={handlePaymentSubmit} className="space-y-4">
                                    <div className="bg-emerald-500/10 border border-emerald-500/30 p-4 rounded-xl mb-4">
                                        <div className="flex justify-between items-center mb-1">
                                            <span className="text-sm text-slate-400">Total Amount</span>
                                            <span className="text-xl font-bold text-emerald-400">$1,500.00</span>
                                        </div>
                                        <div className="text-xs text-slate-500">Semester Hostel Fee • Room {myRoom?.id}</div>
                                    </div>

                                    <div>
                                        <label className="block text-xs font-semibold text-slate-500 uppercase mb-2">Card Holder Name</label>
                                        <input type="text" defaultValue={user.name} className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2.5 text-slate-200 focus:outline-none focus:border-emerald-500" required />
                                    </div>
                                    
                                    <div>
                                        <label className="block text-xs font-semibold text-slate-500 uppercase mb-2">Card Number</label>
                                        <div className="relative">
                                            <input type="text" placeholder="0000 0000 0000 0000" className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2.5 text-slate-200 focus:outline-none focus:border-emerald-500 pl-10" required />
                                            <svg className="w-5 h-5 text-slate-500 absolute left-3 top-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" /></svg>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-500 uppercase mb-2">Expiry Date</label>
                                            <input type="text" placeholder="MM/YY" className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2.5 text-slate-200 focus:outline-none focus:border-emerald-500" required />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-500 uppercase mb-2">CVC</label>
                                            <input type="text" placeholder="123" className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2.5 text-slate-200 focus:outline-none focus:border-emerald-500" required />
                                        </div>
                                    </div>

                                    <button type="submit" className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-3 rounded-xl mt-4 transition-all hover:shadow-lg hover:shadow-emerald-500/25">
                                        Confirm Payment
                                    </button>
                                </form>
                            )}

                            {paymentStep === 'processing' && (
                                <div className="text-center py-8">
                                    <div className="w-16 h-16 border-4 border-emerald-500/30 border-t-emerald-500 rounded-full animate-spin mx-auto mb-6"></div>
                                    <h4 className="text-lg font-semibold text-white">Processing Payment...</h4>
                                    <p className="text-sm text-slate-400 mt-2">Please do not close this window.</p>
                                </div>
                            )}

                            {paymentStep === 'success' && (
                                <div className="text-center py-6 animate-fade-in">
                                    <div className="w-20 h-20 bg-emerald-500/20 text-emerald-500 rounded-full flex items-center justify-center mx-auto mb-6">
                                        <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
                                    </div>
                                    <h4 className="text-2xl font-bold text-white mb-2">Payment Successful!</h4>
                                    <p className="text-slate-400 mb-6">Thank you. Your transaction ID is #TXN{Date.now().toString().slice(-6)}.</p>
                                    <button onClick={() => setIsPaymentModalOpen(false)} className="bg-slate-700 hover:bg-slate-600 text-white px-6 py-2 rounded-lg text-sm font-medium transition-colors">
                                        Close
                                    </button>
                                </div>
                            )}
                        </div>
                     </div>
                 </div>
             )}
        </div>
    );
};

const StudentSupport = ({ issues, setIssues, user }: any) => {
    const [title, setTitle] = useState("");
    const [desc, setDesc] = useState("");
    const [category, setCategory] = useState("Maintenance");
    const [priority, setPriority] = useState<"Low" | "Medium" | "High">("Medium");
    const [showSuccessModal, setShowSuccessModal] = useState(false);
    
    const myIssues = issues.filter((i: Issue) => i.studentId === user.id);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!title.trim()) return;
        const newIssue: Issue = {
            id: Date.now(),
            title,
            description: desc,
            category,
            priority,
            status: 'Open',
            date: new Date().toISOString().split('T')[0],
            studentId: user.id
        };
        setIssues((prev: Issue[]) => [newIssue, ...prev]);
        setTitle("");
        setDesc("");
        setPriority("Medium");
        setShowSuccessModal(true);
    };

    return (
        <div className="p-8 space-y-6 animate-fade-in relative">
            <h2 className="text-2xl font-bold text-white">Support & Complaints</h2>
            
            <div className="bg-slate-800 p-6 rounded-2xl border border-slate-700">
                <h3 className="text-lg font-bold text-white mb-4">File a Complaint</h3>
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-semibold text-slate-500 uppercase mb-2">Category</label>
                            <select 
                                value={category}
                                onChange={e => setCategory(e.target.value)}
                                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-slate-200 focus:outline-none focus:border-emerald-500"
                            >
                                <option>Maintenance</option>
                                <option>Electrical</option>
                                <option>Plumbing</option>
                                <option>Internet</option>
                                <option>Furniture</option>
                                <option>Cleanliness</option>
                                <option>Other</option>
                            </select>
                        </div>
                        <div>
                             <label className="block text-xs font-semibold text-slate-500 uppercase mb-2">Priority</label>
                             <select 
                                value={priority}
                                onChange={e => setPriority(e.target.value as any)}
                                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-slate-200 focus:outline-none focus:border-emerald-500"
                            >
                                <option value="Low">Low</option>
                                <option value="Medium">Medium</option>
                                <option value="High">High</option>
                            </select>
                        </div>
                    </div>
                    <div>
                        <label className="block text-xs font-semibold text-slate-500 uppercase mb-2">Subject</label>
                        <input 
                            className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-slate-200 focus:outline-none focus:border-emerald-500"
                            placeholder="e.g. Broken Light"
                            value={title}
                            onChange={e => setTitle(e.target.value)}
                        />
                    </div>
                    <div>
                         <label className="block text-xs font-semibold text-slate-500 uppercase mb-2">Description</label>
                        <textarea 
                            className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-slate-200 focus:outline-none focus:border-emerald-500 min-h-[100px]"
                            placeholder="Describe the problem in detail..."
                            value={desc}
                            onChange={e => setDesc(e.target.value)}
                        />
                    </div>
                    <button type="submit" className="bg-emerald-600 hover:bg-emerald-500 text-white px-6 py-3 rounded-xl font-medium transition-colors shadow-lg shadow-emerald-500/20 w-full md:w-auto">
                        Submit Complaint
                    </button>
                </form>
            </div>

            <div className="space-y-4">
                <h3 className="text-lg font-bold text-white">My Ticket History</h3>
                {myIssues.length === 0 ? (
                    <p className="text-slate-500 italic">No tickets raised yet.</p>
                ) : (
                    myIssues.map((i: Issue) => (
                        <div key={i.id} className="bg-slate-800 p-4 rounded-xl border border-slate-700 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                            <div>
                                <div className="flex items-center gap-2 mb-1">
                                    <h4 className="text-white font-medium">{i.title}</h4>
                                    <span className={`text-[10px] px-2 py-0.5 rounded border ${
                                        i.priority === 'High' ? 'border-red-500 text-red-400' :
                                        i.priority === 'Medium' ? 'border-orange-500 text-orange-400' :
                                        'border-blue-500 text-blue-400'
                                    }`}>{i.priority}</span>
                                </div>
                                <p className="text-sm text-slate-400">{i.description}</p>
                                <div className="flex gap-3 mt-2 text-xs text-slate-500">
                                    <span>{i.category}</span>
                                    <span>•</span>
                                    <span>{i.date}</span>
                                </div>
                            </div>
                            <span className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap ${
                                i.status === 'Resolved' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-orange-500/10 text-orange-400'
                            }`}>
                                {i.status}
                            </span>
                        </div>
                    ))
                )}
            </div>

            {/* Success Modal */}
            {showSuccessModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in" onClick={() => setShowSuccessModal(false)}>
                    <div className="bg-slate-800 rounded-2xl border border-slate-700 shadow-2xl max-w-sm w-full p-6 text-center transform transition-all scale-100" onClick={e => e.stopPropagation()}>
                        <div className="w-16 h-16 bg-emerald-500/20 text-emerald-500 rounded-full flex items-center justify-center mx-auto mb-4">
                            <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
                        </div>
                        <h3 className="text-xl font-bold text-white mb-2">Complaint Filed!</h3>
                        <p className="text-slate-400 text-sm mb-6">Your ticket has been successfully raised. A warden will review it shortly.</p>
                        <button 
                            onClick={() => setShowSuccessModal(false)}
                            className="bg-emerald-600 hover:bg-emerald-500 text-white w-full py-2.5 rounded-lg font-medium transition-colors"
                        >
                            Okay, Got it
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

// --- AI Components ---

const AIWarden = ({ dataContext }: any) => {
  const [messages, setMessages] = useState<any[]>([
      { role: "model", text: "Hello! I am the Hostel AI Assistant. How can I help you today?" }
  ]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userMsg = { role: 'user', text: input };
    setMessages(prev => [...prev, userMsg]);
    setInput("");
    setIsLoading(true);

    try {
      const ai = new GoogleGenAI({ apiKey: API_KEY });
      const systemInstruction = `
        You are a Hostel Management Assistant.
        CONTEXT: ${JSON.stringify(dataContext)}
        INSTRUCTIONS: Answer based on context. Be professional.
      `;

      const history = messages.map(m => ({ role: m.role, parts: [{ text: m.text }] }));
      
      setMessages(prev => [...prev, { role: 'model', text: "" }]);
      
      const responseStream = await ai.models.generateContentStream({
        model: 'gemini-2.5-flash',
        contents: [...history, { role: 'user', parts: [{ text: input }] }],
        config: { systemInstruction }
      });

      let fullText = "";
      for await (const chunk of responseStream) {
        fullText += chunk.text || "";
        setMessages(prev => {
          const newHistory = [...prev];
          const lastMsg = newHistory[newHistory.length - 1];
          if (lastMsg.role === 'model') lastMsg.text = fullText;
          return newHistory;
        });
      }
    } catch (error: any) {
      setMessages(prev => {
         const newHistory = [...prev];
         const lastMsg = newHistory[newHistory.length - 1];
         lastMsg.text = "Error: " + error.message;
         return newHistory;
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-slate-900">
       <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {messages.map((msg, idx) => (
                <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                     <div className={`max-w-[80%] rounded-2xl px-5 py-3 shadow-md whitespace-pre-wrap ${
                        msg.role === 'user' ? 'bg-indigo-600 text-white rounded-tr-sm' : 'bg-slate-800 border border-slate-700 text-slate-200 rounded-tl-sm'
                     }`}>
                         {msg.text}
                     </div>
                </div>
            ))}
            <div ref={messagesEndRef} />
       </div>
       <div className="p-4 bg-slate-800 border-t border-slate-700 flex gap-2">
           <input
             value={input}
             onChange={(e) => setInput(e.target.value)}
             onKeyDown={(e) => e.key === 'Enter' && handleSend()}
             placeholder="Ask about occupancy, pending fees, or draft a notice..."
             className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-slate-200 focus:outline-none focus:border-indigo-500"
             disabled={isLoading}
           />
           <button onClick={handleSend} disabled={isLoading} className="bg-indigo-600 hover:bg-indigo-500 text-white px-4 rounded-xl transition-colors">
               Send
           </button>
       </div>
    </div>
  );
};


// --- Main App ---

const App = () => {
  const [user, setUser] = useState<User | null>(null);
  const [activeTab, setActiveTab] = useState('dashboard');
  
  // App State (Mock Backend)
  const [users, setUsers] = useState<User[]>(INITIAL_USERS);
  const [rooms, setRooms] = useState<Room[]>(INITIAL_ROOMS);
  const [issues, setIssues] = useState<Issue[]>(INITIAL_ISSUES);
  const [notices, setNotices] = useState<Notice[]>(INITIAL_NOTICES);

  const handleLogin = (role: Role, userData: User) => {
    setUser(userData);
    setActiveTab(role === 'student' ? 'profile' : 'dashboard');
  };

  const handleLogout = () => {
    setUser(null);
    setActiveTab('dashboard');
  };

  if (!user) {
    return <Login onLogin={handleLogin} users={users} />;
  }

  // Render content based on Role and Active Tab
  const renderContent = () => {
    // Admin Views
    if (user.role === 'admin') {
        if (activeTab === 'dashboard') return <AdminDashboard rooms={rooms} issues={issues} notices={notices} users={users} />;
        if (activeTab === 'wardens') return <ManageWardens users={users} setUsers={setUsers} />;
        if (activeTab === 'ai-warden') return <AIWarden dataContext={{ rooms, issues, notices }} />;
        // Reuse Student Profile view for notices management (simplified) or creating notices component
        if (activeTab === 'notices') return <div className="p-8 text-white">Notice Management (Coming Soon)</div>;
    }

    // Warden Views
    if (user.role === 'warden') {
        if (activeTab === 'dashboard') return <WardenDashboard rooms={rooms} issues={issues} issuesUpdater={setIssues} users={users} />;
        if (activeTab === 'admissions') return <StudentAdmission rooms={rooms} setRooms={setRooms} setUsers={setUsers} />;
        if (activeTab === 'rooms') return <RoomGrid rooms={rooms} />;
        if (activeTab === 'ai-warden') return <AIWarden dataContext={{ rooms, issues }} />;
    }

    // Student Views
    if (user.role === 'student') {
        if (activeTab === 'profile') return <StudentProfile user={user} rooms={rooms} setRooms={setRooms} notices={notices} />;
        if (activeTab === 'complaints') return <StudentSupport issues={issues} setIssues={setIssues} user={user} />;
    }

    return <div className="p-8 text-slate-500">View not found</div>;
  };

  return (
    <div className="flex h-screen bg-slate-950 text-slate-200 font-sans">
      <Sidebar role={user.role} user={user} activeTab={activeTab} setActiveTab={setActiveTab} onLogout={handleLogout} />
      <main className="flex-1 flex flex-col overflow-hidden bg-slate-900 relative">
          <header className="h-16 border-b border-slate-800 bg-slate-900/50 backdrop-blur-sm flex items-center justify-between px-8 z-10">
              <h2 className="text-lg font-semibold text-white capitalize">{activeTab.replace('-', ' ')}</h2>
          </header>
          <div className="flex-1 overflow-hidden">
            {renderContent()}
          </div>
      </main>
    </div>
  );
};

const root = createRoot(document.getElementById('root')!);
root.render(<App />);