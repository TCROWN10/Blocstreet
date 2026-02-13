'use client';

import React, { useState, useEffect } from 'react';
import { Users, TrendingUp, DollarSign, Award, Plus, Search, Download, BarChart3, UserPlus, Wallet, Star, AlertTriangle, XCircle } from 'lucide-react';

// USER TABLE INTERFACE
interface User {
  id: string;
  userId: string;
  phoneNumber: string;
  agentId: string;
  dateOnboarded: string;
  walletCreated: boolean;
  walletFunded: boolean;
  firstTransactionDate: string | null;
  totalTransactions: number;
  totalTransactionVolume: number;
  lastTransactionDate: string | null;
  daysSinceLastTransaction: number;
  month2Retention: boolean;
  month3Retention: boolean;
  userStatus: 'Active' | 'Dormant' | 'Dead' | 'Not Started';
}

// AGENT TABLE INTERFACE
interface Agent {
  id: string;
  agentId: string;
  name: string;
  phone: string;
  territory: string;
  dateJoined: string;
  recruitedBy: string;
  status: 'Star' | 'Active' | 'Warning' | 'Deactivate';
}

// TRANSACTION INTERFACE
interface Transaction {
  id: string;
  userId: string;
  agentId: string;
  amount: number;
  date: string;
}

// COMMISSION PAYMENT INTERFACE
interface CommissionPayment {
  id: string;
  agentId: string;
  amount: number;
  date: string;
  month: string;
}

const BlocstreetTracker = () => {
  const [view, setView] = useState<'dashboard' | 'users' | 'agents' | 'transactions'>('dashboard');
  const [users, setUsers] = useState<User[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [commissionPayments, setCommissionPayments] = useState<CommissionPayment[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  
  // Form states
  const [newUser, setNewUser] = useState({ phoneNumber: '', agentId: '' });
  const [newAgent, setNewAgent] = useState({ name: '', phone: '', territory: '', recruitedBy: '' });
  const [newTransaction, setNewTransaction] = useState({ userId: '', amount: '' });
  const [walletUpdate, setWalletUpdate] = useState({ userId: '', walletCreated: false, walletFunded: false });

  // Load data on mount and recalculate once
  useEffect(() => {
    loadData();
  }, []);


  const loadData = () => {
    try {
      const usersData = localStorage.getItem('blocstreet-users');
      const agentsData = localStorage.getItem('blocstreet-agents');
      const transactionsData = localStorage.getItem('blocstreet-transactions');
      const paymentsData = localStorage.getItem('blocstreet-commission-payments');
      
      const loadedUsers = usersData ? JSON.parse(usersData) : [];
      const loadedAgents = agentsData ? JSON.parse(agentsData) : [];
      const loadedTransactions = transactionsData ? JSON.parse(transactionsData) : [];
      const loadedPayments = paymentsData ? JSON.parse(paymentsData) : [];
      
      setUsers(loadedUsers);
      setAgents(loadedAgents);
      setTransactions(loadedTransactions);
      setCommissionPayments(loadedPayments);
      
      // Recalculate user statuses after loading
      if (loadedUsers.length > 0) {
        setTimeout(() => {
          setUsers(currentUsers => {
            const updatedUsers = currentUsers.map(user => {
              const userTransactions = loadedTransactions.filter((t: Transaction) => t.userId === user.id);
              const totalVolume = userTransactions.reduce((sum: number, t: Transaction) => sum + t.amount, 0);
              const firstTx = userTransactions.length > 0 
                ? userTransactions.sort((a: Transaction, b: Transaction) => new Date(a.date).getTime() - new Date(b.date).getTime())[0]
                : null;
              const lastTx = userTransactions.length > 0
                ? userTransactions.sort((a: Transaction, b: Transaction) => new Date(b.date).getTime() - new Date(a.date).getTime())[0]
                : null;

              const updatedUser: User = {
                ...user,
                totalTransactions: userTransactions.length,
                totalTransactionVolume: totalVolume,
                firstTransactionDate: firstTx?.date || null,
                lastTransactionDate: lastTx?.date || null,
                daysSinceLastTransaction: calculateDaysSince(lastTx?.date || null),
                month2Retention: calculateRetention({ ...user, firstTransactionDate: firstTx?.date || null, lastTransactionDate: lastTx?.date || null }, 2),
                month3Retention: calculateRetention({ ...user, firstTransactionDate: firstTx?.date || null, lastTransactionDate: lastTx?.date || null }, 3),
              };
              
              updatedUser.userStatus = calculateUserStatus(updatedUser);
              return updatedUser;
            });
            
            setAgents(currentAgents => {
              setTransactions(currentTransactions => {
                setCommissionPayments(currentPayments => {
                  saveData(updatedUsers, currentAgents, currentTransactions, currentPayments);
                  return currentPayments;
                });
                return currentTransactions;
              });
              return currentAgents;
            });
            
            return updatedUsers;
          });
        }, 100);
      }
    } catch (error) {
      console.error('Error loading data:', error);
    }
  };

  const saveData = (usersToSave: User[], agentsToSave: Agent[], transactionsToSave: Transaction[], paymentsToSave: CommissionPayment[]) => {
    try {
      localStorage.setItem('blocstreet-users', JSON.stringify(usersToSave));
      localStorage.setItem('blocstreet-agents', JSON.stringify(agentsToSave));
      localStorage.setItem('blocstreet-transactions', JSON.stringify(transactionsToSave));
      localStorage.setItem('blocstreet-commission-payments', JSON.stringify(paymentsToSave));
    } catch (error) {
      console.error('Failed to save data:', error);
      alert('Error saving data. Please try again.');
    }
  };

  const generateUserId = (): string => {
    return `USR_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
  };

  const generateAgentId = (): string => {
    return `AGT_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
  };

  const calculateDaysSince = (date: string | null): number => {
    if (!date) return 0;
    const diff = Date.now() - new Date(date).getTime();
    return Math.floor(diff / (1000 * 60 * 60 * 24));
  };

  const calculateUserStatus = (user: User): 'Active' | 'Dormant' | 'Dead' | 'Not Started' => {
    if (!user.walletCreated) return 'Not Started';
    if (!user.walletFunded) return 'Not Started';
    if (user.totalTransactions === 0) return 'Not Started';
    
    const daysSince = calculateDaysSince(user.lastTransactionDate);
    
    if (daysSince <= 30) return 'Active';
    if (daysSince <= 90) return 'Dormant';
    return 'Dead';
  };

  const calculateRetention = (user: User, months: 2 | 3): boolean => {
    if (!user.firstTransactionDate) return false;
    
    const firstTxDate = new Date(user.firstTransactionDate);
    const checkDate = new Date(firstTxDate);
    checkDate.setMonth(checkDate.getMonth() + months);
    
    if (!user.lastTransactionDate) return false;
    const lastTxDate = new Date(user.lastTransactionDate);
    
    return lastTxDate >= checkDate;
  };

  const recalculateUserStatuses = () => {
    setUsers(currentUsers => {
      setTransactions(currentTransactions => {
        const updatedUsers = currentUsers.map(user => {
          const userTransactions = currentTransactions.filter(t => t.userId === user.id);
          const totalVolume = userTransactions.reduce((sum, t) => sum + t.amount, 0);
          const firstTx = userTransactions.length > 0 
            ? userTransactions.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())[0]
            : null;
          const lastTx = userTransactions.length > 0
            ? userTransactions.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())[0]
            : null;

          const updatedUser: User = {
            ...user,
            totalTransactions: userTransactions.length,
            totalTransactionVolume: totalVolume,
            firstTransactionDate: firstTx?.date || null,
            lastTransactionDate: lastTx?.date || null,
            daysSinceLastTransaction: calculateDaysSince(lastTx?.date || null),
            month2Retention: calculateRetention({ ...user, firstTransactionDate: firstTx?.date || null, lastTransactionDate: lastTx?.date || null }, 2),
            month3Retention: calculateRetention({ ...user, firstTransactionDate: firstTx?.date || null, lastTransactionDate: lastTx?.date || null }, 3),
          };
          
          updatedUser.userStatus = calculateUserStatus(updatedUser);
          return updatedUser;
        });
        
        setAgents(currentAgents => {
          setCommissionPayments(currentPayments => {
            saveData(updatedUsers, currentAgents, currentTransactions, currentPayments);
            return currentPayments;
          });
          return currentAgents;
        });
        
        return currentTransactions;
      });
      
      return currentUsers;
    });
  };

  const addUser = () => {
    if (!newUser.phoneNumber || !newUser.agentId) {
      alert('Please fill all fields');
      return;
    }

    let agentFound = false;
    let newUserId = '';
    
    setAgents(currentAgents => {
      const agent = currentAgents.find(a => a.agentId === newUser.agentId);
      if (!agent) {
        alert('Agent ID not found!');
        return currentAgents;
      }
      agentFound = true;

      const user: User = {
        id: generateUserId(),
        userId: generateUserId(),
        phoneNumber: newUser.phoneNumber,
        agentId: newUser.agentId,
        dateOnboarded: new Date().toISOString(),
        walletCreated: false,
        walletFunded: false,
        firstTransactionDate: null,
        totalTransactions: 0,
        totalTransactionVolume: 0,
        lastTransactionDate: null,
        daysSinceLastTransaction: 0,
        month2Retention: false,
        month3Retention: false,
        userStatus: 'Not Started',
      };
      
      newUserId = user.userId;

      setUsers(currentUsers => {
        const updatedUsers = [...currentUsers, user];
        setTransactions(currentTransactions => {
          setCommissionPayments(currentPayments => {
            saveData(updatedUsers, currentAgents, currentTransactions, currentPayments);
            return currentPayments;
          });
          return currentTransactions;
        });
        return updatedUsers;
      });
      
      return currentAgents;
    });
    
    if (agentFound) {
      setNewUser({ phoneNumber: '', agentId: '' });
      alert(`User onboarded! User ID: ${newUserId}`);
    }
  };

  const updateWallet = () => {
    if (!walletUpdate.userId) {
      alert('Please select a user');
      return;
    }

    setUsers(currentUsers => {
      const updatedUsers = currentUsers.map(u =>
        u.id === walletUpdate.userId
          ? { ...u, walletCreated: walletUpdate.walletCreated, walletFunded: walletUpdate.walletFunded }
          : u
      );
      
      setAgents(currentAgents => {
        setTransactions(currentTransactions => {
          setCommissionPayments(currentPayments => {
            saveData(updatedUsers, currentAgents, currentTransactions, currentPayments);
            return currentPayments;
          });
          return currentTransactions;
        });
        return currentAgents;
      });
      
      setWalletUpdate({ userId: '', walletCreated: false, walletFunded: false });
      alert('Wallet status updated!');
      return updatedUsers;
    });
  };

  const addTransaction = () => {
    if (!newTransaction.userId || !newTransaction.amount) {
      alert('Please fill all fields');
      return;
    }

    let userFound = false;
    let userAgentId = '';

    setUsers(currentUsers => {
      const user = currentUsers.find(u => u.id === newTransaction.userId);
      if (!user) {
        alert('User ID not found!');
        return currentUsers;
      }
      userFound = true;
      userAgentId = user.agentId;

      const transaction: Transaction = {
      id: Date.now().toString(),
        userId: newTransaction.userId,
        agentId: user.agentId,
        amount: parseFloat(newTransaction.amount),
      date: new Date().toISOString(),
      };

      setTransactions(currentTransactions => {
        const updatedTransactions = [...currentTransactions, transaction];
        
        setAgents(currentAgents => {
          setCommissionPayments(currentPayments => {
            saveData(currentUsers, currentAgents, updatedTransactions, currentPayments);
            return currentPayments;
          });
          return currentAgents;
        });
        
        // Recalculate user stats with new transaction
        setTimeout(() => {
          setUsers(prevUsers => {
            const recalculatedUsers = prevUsers.map(u => {
              const userTransactions = updatedTransactions.filter(t => t.userId === u.id);
              const totalVolume = userTransactions.reduce((sum, t) => sum + t.amount, 0);
              const firstTx = userTransactions.length > 0 
                ? userTransactions.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())[0]
                : null;
              const lastTx = userTransactions.length > 0
                ? userTransactions.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())[0]
                : null;

              const updatedUser: User = {
                ...u,
                totalTransactions: userTransactions.length,
                totalTransactionVolume: totalVolume,
                firstTransactionDate: firstTx?.date || null,
                lastTransactionDate: lastTx?.date || null,
                daysSinceLastTransaction: calculateDaysSince(lastTx?.date || null),
                month2Retention: calculateRetention({ ...u, firstTransactionDate: firstTx?.date || null, lastTransactionDate: lastTx?.date || null }, 2),
                month3Retention: calculateRetention({ ...u, firstTransactionDate: firstTx?.date || null, lastTransactionDate: lastTx?.date || null }, 3),
              };
              
              updatedUser.userStatus = calculateUserStatus(updatedUser);
              return updatedUser;
            });
            
            setAgents(currentAgents => {
              setTransactions(currentTransactions => {
                setCommissionPayments(currentPayments => {
                  saveData(recalculatedUsers, currentAgents, currentTransactions, currentPayments);
                  return currentPayments;
                });
                return currentTransactions;
              });
              return currentAgents;
            });
            
            return recalculatedUsers;
          });
        }, 50);
        
        return updatedTransactions;
      });
      
      return currentUsers;
    });
    
    if (userFound) {
      setNewTransaction({ userId: '', amount: '' });
      alert('Transaction recorded!');
    }
  };

  const addAgent = () => {
    if (!newAgent.name || !newAgent.phone || !newAgent.territory) {
      alert('Please fill all fields');
      return;
    }

    const agent: Agent = {
      id: generateAgentId(),
      agentId: generateAgentId(),
      name: newAgent.name,
      phone: newAgent.phone,
      territory: newAgent.territory,
      dateJoined: new Date().toISOString(),
      recruitedBy: newAgent.recruitedBy || 'N/A',
      status: 'Active',
    };

    setAgents(currentAgents => {
      const updatedAgents = [...currentAgents, agent];
      
      setUsers(currentUsers => {
        setTransactions(currentTransactions => {
          setCommissionPayments(currentPayments => {
            saveData(currentUsers, updatedAgents, currentTransactions, currentPayments);
            return currentPayments;
          });
          return currentTransactions;
        });
        return currentUsers;
      });
      
      setNewAgent({ name: '', phone: '', territory: '', recruitedBy: '' });
      alert(`Agent added! Agent ID: ${agent.agentId}`);
      return updatedAgents;
    });
  };

  // Calculate Agent Metrics
  const calculateAgentMetrics = (agentId: string) => {
    const agentUsers = users.filter(u => u.agentId === agentId);
    const now = new Date();
    const currentMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const last30Days = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const last60Days = new Date(now.getTime() - 60 * 24 * 60 * 60 * 1000);

    const totalUsersOnboarded = agentUsers.length;
    const totalWalletsCreated = agentUsers.filter(u => u.walletCreated).length;
    const totalWalletsFunded = agentUsers.filter(u => u.walletFunded).length;
    const totalUsersWhoTraded = agentUsers.filter(u => u.totalTransactions > 0).length;
    
    const activationRate = totalWalletsCreated > 0 
      ? (totalWalletsFunded / totalWalletsCreated) * 100 
      : 0;
    
    const tradeRate = totalWalletsFunded > 0
      ? (totalUsersWhoTraded / totalWalletsFunded) * 100
      : 0;

    const month2RetentionUsers = agentUsers.filter(u => u.month2Retention).length;
    const month2RetentionRate = totalUsersWhoTraded > 0
      ? (month2RetentionUsers / totalUsersWhoTraded) * 100
      : 0;

    const month3RetentionUsers = agentUsers.filter(u => u.month3Retention).length;
    const month3RetentionRate = totalUsersWhoTraded > 0
      ? (month3RetentionUsers / totalUsersWhoTraded) * 100
      : 0;

    const allTransactions = transactions.filter(t => t.agentId === agentId);
    const totalTransactionVolume = allTransactions.reduce((sum, t) => sum + t.amount, 0);
    const averageTransactionSize = allTransactions.length > 0
      ? totalTransactionVolume / allTransactions.length
      : 0;

    const newUsersThisMonth = agentUsers.filter(u => 
      new Date(u.dateOnboarded) >= currentMonth
    ).length;

    const fundedUsersThisMonth = agentUsers.filter(u => 
      u.walletFunded && new Date(u.dateOnboarded) >= currentMonth
    ).length;

    const fundedUsersLast30Days = agentUsers.filter(u => 
      u.walletFunded && new Date(u.dateOnboarded) >= last30Days
    ).length;

    // Determine Commission Tier
    let commissionTier: 'Tier 1' | 'Tier 2' | 'Tier 3' = 'Tier 3';
    if (activationRate >= 60 && month2RetentionRate >= 30 && newUsersThisMonth >= 8) {
      commissionTier = 'Tier 1';
    } else if (activationRate >= 40 && month2RetentionRate >= 20 && newUsersThisMonth >= 5) {
      commissionTier = 'Tier 2';
    }

    // Calculate Commission (simplified - adjust based on your commission structure)
    const commissionRate = commissionTier === 'Tier 1' ? 0.25 : commissionTier === 'Tier 2' ? 0.20 : 0.15;
    const thisMonthTransactions = allTransactions.filter(t => 
      new Date(t.date) >= currentMonth
    );
    const commissionEarnedThisMonth = thisMonthTransactions.reduce((sum, t) => sum + (t.amount * commissionRate), 0);
    
    const thisMonthPayments = commissionPayments.filter(p => 
      p.agentId === agentId && new Date(p.month) >= currentMonth.toISOString()
    );
    const commissionPaidOut = thisMonthPayments.reduce((sum, p) => sum + p.amount, 0);
    const commissionBalanceOwed = commissionEarnedThisMonth - commissionPaidOut;

    // Determine Agent Status
    let status: 'Star' | 'Active' | 'Warning' | 'Deactivate' = 'Active';
    if (activationRate >= 60 && month2RetentionRate >= 30 && newUsersThisMonth >= 8) {
      status = 'Star';
    } else if (activationRate < 20 || fundedUsersLast30Days < 2) {
      status = 'Deactivate';
    } else if (activationRate < 40 || fundedUsersThisMonth < 5) {
      status = 'Warning';
    }

    return {
      totalUsersOnboarded,
      totalWalletsCreated,
      totalWalletsFunded,
      totalUsersWhoTraded,
      activationRate,
      tradeRate,
      month2RetentionRate,
      month3RetentionRate,
      totalTransactionVolume,
      averageTransactionSize,
      commissionTier,
      commissionEarnedThisMonth,
      commissionPaidOut,
      commissionBalanceOwed,
      status,
      newUsersThisMonth,
      fundedUsersThisMonth,
      fundedUsersLast30Days,
    };
  };

  const getAgentTableData = () => {
    return agents.map(agent => {
      const metrics = calculateAgentMetrics(agent.agentId);
      return {
        ...agent,
        ...metrics,
      };
    });
  };

  const filteredUsers = users.filter(u =>
    u.phoneNumber.includes(searchTerm) ||
    u.userId.toLowerCase().includes(searchTerm.toLowerCase()) ||
    u.agentId.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const agentTableData = getAgentTableData();

  const exportUsersData = () => {
    const csvContent = [
      ['USER TABLE'],
      ['User ID', 'Phone Number', 'Agent ID', 'Date Onboarded', 'Wallet Created', 'Wallet Funded', 
       'First Transaction Date', 'Total Transactions', 'Total Volume (NGN)', 'Last Transaction Date',
       'Days Since Last Transaction', 'Month 2 Retention', 'Month 3 Retention', 'User Status'],
      ...users.map(u => [
        u.userId,
        u.phoneNumber,
        u.agentId,
        new Date(u.dateOnboarded).toLocaleDateString(),
        u.walletCreated ? 'Yes' : 'No',
        u.walletFunded ? 'Yes' : 'No',
        u.firstTransactionDate ? new Date(u.firstTransactionDate).toLocaleDateString() : 'N/A',
        u.totalTransactions,
        u.totalTransactionVolume.toFixed(2),
        u.lastTransactionDate ? new Date(u.lastTransactionDate).toLocaleDateString() : 'N/A',
        u.daysSinceLastTransaction,
        u.month2Retention ? 'Yes' : 'No',
        u.month3Retention ? 'Yes' : 'No',
        u.userStatus,
      ])
    ].map(row => row.join(',')).join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `blocstreet-users-${Date.now()}.csv`;
    a.click();
  };

  const exportAgentsData = () => {
    const csvContent = [
      ['AGENT TABLE'],
      ['Agent ID', 'Name', 'Phone', 'Territory', 'Date Joined', 'Recruited By',
       'Total Users Onboarded', 'Total Wallets Created', 'Total Wallets Funded', 'Total Users Who Traded',
       'Activation Rate %', 'Trade Rate %', 'Month 2 Retention %', 'Month 3 Retention %',
       'Total Transaction Volume (NGN)', 'Average Transaction Size (NGN)', 'Commission Tier',
       'Commission Earned This Month', 'Commission Paid Out', 'Commission Balance Owed', 'Status'],
      ...agentTableData.map(a => [
        a.agentId,
        a.name,
        a.phone,
        a.territory,
        new Date(a.dateJoined).toLocaleDateString(),
        a.recruitedBy,
        a.totalUsersOnboarded,
        a.totalWalletsCreated,
        a.totalWalletsFunded,
        a.totalUsersWhoTraded,
        a.activationRate.toFixed(2),
        a.tradeRate.toFixed(2),
        a.month2RetentionRate.toFixed(2),
        a.month3RetentionRate.toFixed(2),
        a.totalTransactionVolume.toFixed(2),
        a.averageTransactionSize.toFixed(2),
        a.commissionTier,
        a.commissionEarnedThisMonth.toFixed(2),
        a.commissionPaidOut.toFixed(2),
        a.commissionBalanceOwed.toFixed(2),
        a.status,
      ])
    ].map(row => row.join(',')).join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `blocstreet-agents-${Date.now()}.csv`;
    a.click();
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'Star':
        return <Star className="text-yellow-400" size={16} />;
      case 'Warning':
        return <AlertTriangle className="text-yellow-500" size={16} />;
      case 'Deactivate':
        return <XCircle className="text-red-500" size={16} />;
      default:
        return <Users className="text-green-400" size={16} />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Star':
        return 'bg-yellow-500/20 text-yellow-300 border-yellow-500';
      case 'Warning':
        return 'bg-yellow-500/20 text-yellow-300 border-yellow-500';
      case 'Deactivate':
        return 'bg-red-500/20 text-red-300 border-red-500';
      default:
        return 'bg-green-500/20 text-green-300 border-green-500';
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-900 via-blue-900 to-indigo-900 text-white p-4">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold mb-2 bg-gradient-to-r from-yellow-400 to-orange-500 bg-clip-text text-transparent">
            BLOCSTREET
          </h1>
          <p className="text-blue-200">Agent Flow Tracker & Performance System</p>
        </div>

        {/* Navigation */}
        <div className="flex gap-2 mb-6 flex-wrap">
          {['dashboard', 'users', 'agents', 'transactions'].map(tab => (
            <button
              key={tab}
              onClick={() => setView(tab as typeof view)}
              className={`px-4 py-2 rounded-lg font-medium transition-all ${
                view === tab 
                  ? 'bg-yellow-500 text-black' 
                  : 'bg-white/10 hover:bg-white/20'
              }`}
            >
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </button>
          ))}
          <div className="ml-auto flex gap-2">
          <button
              onClick={exportUsersData}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 flex items-center gap-2"
            >
              <Download size={18} /> Export Users
            </button>
          <button
              onClick={exportAgentsData}
              className="px-4 py-2 rounded-lg bg-green-600 hover:bg-green-700 flex items-center gap-2"
          >
              <Download size={18} /> Export Agents
          </button>
          </div>
        </div>

        {/* Dashboard View */}
        {view === 'dashboard' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white/10 backdrop-blur-lg rounded-xl p-6 border border-white/20">
                <div className="flex items-center justify-between mb-2">
                  <Users className="text-blue-400" size={24} />
                  <span className="text-2xl font-bold">{users.length}</span>
                </div>
                <p className="text-sm text-blue-200">Total Users</p>
                <p className="text-xs text-blue-300 mt-1">{users.filter(u => u.userStatus === 'Active').length} active</p>
              </div>

              <div className="bg-white/10 backdrop-blur-lg rounded-xl p-6 border border-white/20">
                <div className="flex items-center justify-between mb-2">
                  <UserPlus className="text-green-400" size={24} />
                  <span className="text-2xl font-bold">{agents.length}</span>
                </div>
                <p className="text-sm text-green-200">Total Agents</p>
                <p className="text-xs text-green-300 mt-1">{agentTableData.filter(a => a.status === 'Star').length} stars</p>
              </div>

              <div className="bg-white/10 backdrop-blur-lg rounded-xl p-6 border border-white/20">
                <div className="flex items-center justify-between mb-2">
                  <Wallet className="text-yellow-400" size={24} />
                  <span className="text-2xl font-bold">{users.filter(u => u.walletFunded).length}</span>
                </div>
                <p className="text-sm text-yellow-200">Funded Wallets</p>
                <p className="text-xs text-yellow-300 mt-1">{users.filter(u => u.walletCreated).length} created</p>
              </div>

              <div className="bg-white/10 backdrop-blur-lg rounded-xl p-6 border border-white/20">
                <div className="flex items-center justify-between mb-2">
                  <DollarSign className="text-purple-400" size={24} />
                  <span className="text-2xl font-bold">₦{(transactions.reduce((sum, t) => sum + t.amount, 0) / 1000).toFixed(1)}k</span>
                </div>
                <p className="text-sm text-purple-200">Total Volume</p>
                <p className="text-xs text-purple-300 mt-1">{transactions.length} transactions</p>
              </div>
            </div>

            {/* Top Agents */}
            <div className="bg-white/10 backdrop-blur-lg rounded-xl p-6 border border-white/20">
              <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
                <BarChart3 size={24} className="text-yellow-400" />
                Top Performing Agents
              </h3>
              <div className="space-y-3">
                {agentTableData
                  .sort((a, b) => b.totalTransactionVolume - a.totalTransactionVolume)
                  .slice(0, 5)
                  .map((agent, idx) => (
                    <div key={agent.agentId} className="flex items-center justify-between bg-white/5 rounded-lg p-3">
                    <div className="flex items-center gap-3">
                      <span className="text-2xl font-bold text-yellow-400">#{idx + 1}</span>
                      <div>
                        <p className="font-medium">{agent.name}</p>
                          <p className="text-sm text-gray-300">{agent.agentId} • {agent.territory}</p>
                      </div>
                    </div>
                    <div className="text-right">
                        <p className="font-bold text-green-400">{agent.totalUsersWhoTraded} traders</p>
                        <p className="text-sm text-gray-300">₦{(agent.totalTransactionVolume / 1000).toFixed(1)}k volume</p>
                        <span className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs mt-1 ${getStatusColor(agent.status)}`}>
                          {getStatusIcon(agent.status)}
                          {agent.status}
                        </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Users Table View */}
        {view === 'users' && (
          <div className="space-y-6">
            {/* Add User Form */}
            <div className="bg-white/10 backdrop-blur-lg rounded-xl p-6 border border-white/20">
              <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
                <UserPlus size={24} className="text-green-400" />
                Onboard New User
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <input
                  type="tel"
                  placeholder="Phone Number"
                  value={newUser.phoneNumber}
                  onChange={(e) => setNewUser({...newUser, phoneNumber: e.target.value})}
                  className="px-4 py-2 rounded-lg bg-white/10 border border-white/20 focus:border-yellow-400 outline-none"
                />
                <select
                  value={newUser.agentId}
                  onChange={(e) => setNewUser({...newUser, agentId: e.target.value})}
                  className="px-4 py-2 rounded-lg bg-white/10 border border-white/20 focus:border-yellow-400 outline-none"
                  aria-label="Select Agent"
                >
                  <option value="">Select Agent</option>
                  {agents.map(agent => (
                    <option key={agent.id} value={agent.agentId}>{agent.name} ({agent.agentId})</option>
                  ))}
                </select>
                <button
                  onClick={addUser}
                  className="px-4 py-2 rounded-lg bg-green-600 hover:bg-green-700 font-medium"
                >
                  Onboard User
                </button>
              </div>
            </div>

            {/* Wallet Update Form */}
            <div className="bg-white/10 backdrop-blur-lg rounded-xl p-6 border border-white/20">
              <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
                <Wallet size={24} className="text-blue-400" />
                Update Wallet Status
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <select
                  value={walletUpdate.userId}
                  onChange={(e) => setWalletUpdate({...walletUpdate, userId: e.target.value})}
                  className="px-4 py-2 rounded-lg bg-white/10 border border-white/20 focus:border-blue-400 outline-none"
                  aria-label="Select User"
                >
                  <option value="">Select User</option>
                  {users.map(user => (
                    <option key={user.id} value={user.id}>{user.phoneNumber} ({user.userId})</option>
                  ))}
                </select>
                <label className="flex items-center gap-2 px-4 py-2 rounded-lg bg-white/10 border border-white/20">
                  <input
                    type="checkbox"
                    checked={walletUpdate.walletCreated}
                    onChange={(e) => setWalletUpdate({...walletUpdate, walletCreated: e.target.checked})}
                    className="rounded"
                  />
                  <span>Wallet Created</span>
                </label>
                <label className="flex items-center gap-2 px-4 py-2 rounded-lg bg-white/10 border border-white/20">
                  <input
                    type="checkbox"
                    checked={walletUpdate.walletFunded}
                    onChange={(e) => setWalletUpdate({...walletUpdate, walletFunded: e.target.checked})}
                    className="rounded"
                  />
                  <span>Wallet Funded</span>
                </label>
                <button
                  onClick={updateWallet}
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 font-medium"
                >
                  Update Wallet
                </button>
              </div>
            </div>

            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-3 text-gray-400" size={20} />
              <input
                type="text"
                placeholder="Search users by phone, user ID, or agent ID..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-3 rounded-lg bg-white/10 border border-white/20 focus:border-yellow-400 outline-none"
              />
            </div>

            {/* Users Table */}
            <div className="bg-white/10 backdrop-blur-lg rounded-xl border border-white/20 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-black/30">
                    <tr>
                      <th className="px-4 py-3 text-left font-semibold">User ID</th>
                      <th className="px-4 py-3 text-left font-semibold">Phone</th>
                      <th className="px-4 py-3 text-left font-semibold">Agent ID</th>
                      <th className="px-4 py-3 text-left font-semibold">Onboarded</th>
                      <th className="px-4 py-3 text-left font-semibold">Wallet</th>
                      <th className="px-4 py-3 text-left font-semibold">Transactions</th>
                      <th className="px-4 py-3 text-left font-semibold">Volume (NGN)</th>
                      <th className="px-4 py-3 text-left font-semibold">Last Tx</th>
                      <th className="px-4 py-3 text-left font-semibold">Retention</th>
                      <th className="px-4 py-3 text-left font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredUsers.map(user => (
                      <tr key={user.id} className="border-t border-white/10 hover:bg-white/5">
                        <td className="px-4 py-3 font-mono text-xs">{user.userId.substring(0, 12)}...</td>
                        <td className="px-4 py-3">{user.phoneNumber}</td>
                        <td className="px-4 py-3 font-mono text-xs">{user.agentId.substring(0, 12)}...</td>
                        <td className="px-4 py-3">{new Date(user.dateOnboarded).toLocaleDateString()}</td>
                        <td className="px-4 py-3">
                          <div className="flex flex-col gap-1">
                            <span className={user.walletCreated ? 'text-green-400' : 'text-gray-500'}>
                              {user.walletCreated ? '✓ Created' : '✗ Not Created'}
                            </span>
                            <span className={user.walletFunded ? 'text-green-400' : 'text-gray-500'}>
                              {user.walletFunded ? '✓ Funded' : '✗ Not Funded'}
                            </span>
                      </div>
                        </td>
                        <td className="px-4 py-3">{user.totalTransactions}</td>
                        <td className="px-4 py-3 font-bold">₦{user.totalTransactionVolume.toFixed(2)}</td>
                        <td className="px-4 py-3">
                          {user.lastTransactionDate 
                            ? `${new Date(user.lastTransactionDate).toLocaleDateString()} (${user.daysSinceLastTransaction}d ago)`
                            : 'N/A'}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-col gap-1 text-xs">
                            <span className={user.month2Retention ? 'text-green-400' : 'text-gray-500'}>
                              M2: {user.month2Retention ? 'Yes' : 'No'}
                            </span>
                            <span className={user.month3Retention ? 'text-green-400' : 'text-gray-500'}>
                              M3: {user.month3Retention ? 'Yes' : 'No'}
                      </span>
                    </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-1 rounded text-xs ${
                            user.userStatus === 'Active' ? 'bg-green-500/20 text-green-300' :
                            user.userStatus === 'Dormant' ? 'bg-yellow-500/20 text-yellow-300' :
                            user.userStatus === 'Dead' ? 'bg-red-500/20 text-red-300' :
                            'bg-gray-500/20 text-gray-300'
                          }`}>
                            {user.userStatus}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                    </div>
            </div>
          </div>
        )}

        {/* Agents Table View */}
        {view === 'agents' && (
          <div className="space-y-6">
            {/* Add Agent Form */}
            <div className="bg-white/10 backdrop-blur-lg rounded-xl p-6 border border-white/20">
              <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
                <Plus size={24} className="text-green-400" />
                Register New Agent
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
                <input
                  type="text"
                  placeholder="Full Name"
                  value={newAgent.name}
                  onChange={(e) => setNewAgent({...newAgent, name: e.target.value})}
                  className="px-4 py-2 rounded-lg bg-white/10 border border-white/20 focus:border-yellow-400 outline-none"
                />
                <input
                  type="tel"
                  placeholder="Phone Number"
                  value={newAgent.phone}
                  onChange={(e) => setNewAgent({...newAgent, phone: e.target.value})}
                  className="px-4 py-2 rounded-lg bg-white/10 border border-white/20 focus:border-yellow-400 outline-none"
                />
                <input
                  type="text"
                  placeholder="Territory"
                  value={newAgent.territory}
                  onChange={(e) => setNewAgent({...newAgent, territory: e.target.value})}
                  className="px-4 py-2 rounded-lg bg-white/10 border border-white/20 focus:border-yellow-400 outline-none"
                />
                <input
                  type="text"
                  placeholder="Recruited By (optional)"
                  value={newAgent.recruitedBy}
                  onChange={(e) => setNewAgent({...newAgent, recruitedBy: e.target.value})}
                  className="px-4 py-2 rounded-lg bg-white/10 border border-white/20 focus:border-yellow-400 outline-none"
                />
                <button
                  onClick={addAgent}
                  className="px-4 py-2 rounded-lg bg-green-600 hover:bg-green-700 font-medium"
                >
                  Add Agent
                </button>
              </div>
            </div>

            {/* Agents Table */}
            <div className="bg-white/10 backdrop-blur-lg rounded-xl border border-white/20 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-black/30">
                    <tr>
                      <th className="px-3 py-2 text-left font-semibold">Agent ID</th>
                      <th className="px-3 py-2 text-left font-semibold">Name</th>
                      <th className="px-3 py-2 text-left font-semibold">Territory</th>
                      <th className="px-3 py-2 text-left font-semibold">Users</th>
                      <th className="px-3 py-2 text-left font-semibold">Wallets</th>
                      <th className="px-3 py-2 text-left font-semibold">Activation %</th>
                      <th className="px-3 py-2 text-left font-semibold">Trade %</th>
                      <th className="px-3 py-2 text-left font-semibold">Retention M2/M3</th>
                      <th className="px-3 py-2 text-left font-semibold">Volume</th>
                      <th className="px-3 py-2 text-left font-semibold">Tier</th>
                      <th className="px-3 py-2 text-left font-semibold">Commission</th>
                      <th className="px-3 py-2 text-left font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {agentTableData.map(agent => (
                      <tr key={agent.agentId} className="border-t border-white/10 hover:bg-white/5">
                        <td className="px-3 py-2 font-mono">{agent.agentId.substring(0, 10)}...</td>
                        <td className="px-3 py-2 font-medium">{agent.name}</td>
                        <td className="px-3 py-2">{agent.territory}</td>
                        <td className="px-3 py-2">
                          <div className="flex flex-col">
                            <span>{agent.totalUsersOnboarded} onboarded</span>
                            <span className="text-gray-400">{agent.totalUsersWhoTraded} traded</span>
                          </div>
                        </td>
                        <td className="px-3 py-2">
                          <div className="flex flex-col">
                            <span>{agent.totalWalletsCreated} created</span>
                            <span className="text-green-400">{agent.totalWalletsFunded} funded</span>
                      </div>
                        </td>
                        <td className="px-3 py-2">
                          <span className={agent.activationRate >= 60 ? 'text-green-400' : agent.activationRate >= 40 ? 'text-yellow-400' : 'text-red-400'}>
                            {agent.activationRate.toFixed(1)}%
                      </span>
                        </td>
                        <td className="px-3 py-2">{agent.tradeRate.toFixed(1)}%</td>
                        <td className="px-3 py-2">
                          <div className="flex flex-col">
                            <span>{agent.month2RetentionRate.toFixed(1)}%</span>
                            <span className="text-gray-400">{agent.month3RetentionRate.toFixed(1)}%</span>
                    </div>
                        </td>
                        <td className="px-3 py-2">
                          <div className="flex flex-col">
                            <span className="font-bold">₦{(agent.totalTransactionVolume / 1000).toFixed(1)}k</span>
                            <span className="text-gray-400">Avg: ₦{agent.averageTransactionSize.toFixed(0)}</span>
                    </div>
                        </td>
                        <td className="px-3 py-2">
                          <span className={`px-2 py-1 rounded text-xs ${
                            agent.commissionTier === 'Tier 1' ? 'bg-yellow-500/20 text-yellow-300' :
                            agent.commissionTier === 'Tier 2' ? 'bg-blue-500/20 text-blue-300' :
                            'bg-gray-500/20 text-gray-300'
                          }`}>
                            {agent.commissionTier}
                          </span>
                        </td>
                        <td className="px-3 py-2">
                          <div className="flex flex-col">
                            <span className="text-green-400">₦{agent.commissionEarnedThisMonth.toFixed(0)}</span>
                            <span className="text-gray-400">Paid: ₦{agent.commissionPaidOut.toFixed(0)}</span>
                            <span className="text-yellow-400">Owed: ₦{agent.commissionBalanceOwed.toFixed(0)}</span>
                      </div>
                        </td>
                        <td className="px-3 py-2">
                          <span className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs border ${getStatusColor(agent.status)}`}>
                            {getStatusIcon(agent.status)}
                            {agent.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Transactions View */}
        {view === 'transactions' && (
          <div className="space-y-6">
            {/* Add Transaction Form */}
            <div className="bg-white/10 backdrop-blur-lg rounded-xl p-6 border border-white/20">
              <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
                <Plus size={24} className="text-blue-400" />
                Record Transaction
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <select
                  value={newTransaction.userId}
                  onChange={(e) => setNewTransaction({...newTransaction, userId: e.target.value})}
                  className="px-4 py-2 rounded-lg bg-white/10 border border-white/20 focus:border-blue-400 outline-none"
                  aria-label="Select User"
                >
                  <option value="">Select User</option>
                  {users.filter(u => u.walletFunded).map(user => (
                    <option key={user.id} value={user.id}>{user.phoneNumber} ({user.userId.substring(0, 10)}...)</option>
                  ))}
                </select>
                <input
                  type="number"
                  placeholder="Amount (NGN)"
                  value={newTransaction.amount}
                  onChange={(e) => setNewTransaction({...newTransaction, amount: e.target.value})}
                  className="px-4 py-2 rounded-lg bg-white/10 border border-white/20 focus:border-blue-400 outline-none"
                />
                <button
                  onClick={addTransaction}
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 font-medium"
                >
                  Record Transaction
                </button>
                      </div>
                    </div>

            {/* Transactions List */}
            <div className="bg-white/10 backdrop-blur-lg rounded-xl border border-white/20 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-black/30">
                    <tr>
                      <th className="px-4 py-3 text-left text-sm font-semibold">Date</th>
                      <th className="px-4 py-3 text-left text-sm font-semibold">User ID</th>
                      <th className="px-4 py-3 text-left text-sm font-semibold">Agent ID</th>
                      <th className="px-4 py-3 text-left text-sm font-semibold">Amount (NGN)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...transactions].reverse().map(transaction => {
                      const user = users.find(u => u.id === transaction.userId);
                      return (
                        <tr key={transaction.id} className="border-t border-white/10 hover:bg-white/5">
                          <td className="px-4 py-3 text-sm">{new Date(transaction.date).toLocaleString()}</td>
                          <td className="px-4 py-3 text-sm font-mono">{user?.userId.substring(0, 12)}...</td>
                          <td className="px-4 py-3 text-sm font-mono">{transaction.agentId.substring(0, 12)}...</td>
                          <td className="px-4 py-3 text-sm font-bold">₦{transaction.amount.toFixed(2)}</td>
                      </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default BlocstreetTracker;
