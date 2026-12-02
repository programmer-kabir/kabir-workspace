import React from 'react';
import { useAuth } from '../context/AuthContext';
import { useDeveloperConsole } from '../hooks/useDeveloperConsole';
import DeveloperHeader from './DeveloperConsole/DeveloperHeader';
import TelemetryTab from './DeveloperConsole/TelemetryTab';
import ImpersonatorTab from './DeveloperConsole/ImpersonatorTab';
import SystemLogsTab from './DeveloperConsole/SystemLogsTab';
import ApiTesterTab from './DeveloperConsole/ApiTesterTab';
import CronsTab from './DeveloperConsole/CronsTab';
import DatabaseTab from './DeveloperConsole/DatabaseTab';
import ServerCodeEditorTab from './DeveloperConsole/ServerCodeEditorTab';
import ClearServerErrorLogModal from './DeveloperConsole/ClearServerErrorLogModal';
import BackupProgressModal from './DeveloperConsole/BackupProgressModal';
import { getApiBase } from '../utils/api';

export default function DeveloperConsoleView({ currentRoute = '/developer', onNavigate }) {
  const { currentUser } = useAuth();
  const API_BASE = (getApiBase() || '').replace(/\/+$/, '') + '/';

  const {
    activeTab,
    telemetry,
    pusherStatus,
    cronLoading,
    cronOutput, setCronOutput,
    cronHistory,
    selectedCronTab, setSelectedCronTab,
    logFilter, setLogFilter,
    janitorStats,
    janitorLoading,
    janitorCleaning,
    janitorScope,
    users,
    usersLoading,
    userSearch, setUserSearch,
    selectedRoleFilter, setSelectedRoleFilter,
    impersonatingId,
    logSubTab, setLogSubTab,
    serverErrorLog,
    serverLogLoading,
    liveTail, setLiveTail,
    backupLoading,
    fullBackupLoading,
    lastBackup,
    testerSubTab, setTesterSubTab,
    apiDirectory,
    apiCategories,
    apiDirectoryLoading,
    apiSearchQuery, setApiSearchQuery,
    apiCategoryFilter, setApiCategoryFilter,
    selectedApi,
    reqMethod, setReqMethod,
    reqPath, setReqPath,
    rawJsonBody, setRawJsonBody,
    autoAttachToken, setAutoAttachToken,
    apiExecuting,
    apiResponse,
    maintenanceSaving,
    editMaintenanceMsg, setEditMaintenanceMsg,
    editUserMaintenanceMsg, setEditUserMaintenanceMsg,
    wsLiveReceived,
    progressModal, setProgressModal,
    maintenanceConfig,
    isClearModalOpen, setIsClearModalOpen,
    setLogs,
    fetchUsers,
    handleImpersonate,
    fetchServerErrorLog,
    confirmClearServerErrorLog,
    handleToggleMaintenance,
    handleSetUserRouteRestriction,
    handleRemoveUserRouteRestriction,
    handleDownloadSnapshot,
    handleDownloadFullSystemSnapshot,
    handleExecuteRequest,
    handleTestPing,
    fetchApiDirectory,
    handleSelectApi,
    fetchJanitorStats,
    handleRunJanitorClean,
    handleRunCron,
    copySpecs,
    filteredLogs,
  } = useDeveloperConsole({ currentRoute, onNavigate });

  return (
    <div className="space-y-6 animate-fadeIn pb-16 select-text mx-auto">
      {/* 1. Overview Header Banner (Only on Overview page — no bloated horizontal tabs) */}
      {activeTab === 'overview' && <DeveloperHeader />}

      {/* 2. Standalone Page Content */}
      {activeTab === 'overview' && (
        <TelemetryTab
          telemetry={telemetry}
          copySpecs={copySpecs}
          currentUser={currentUser}
          users={users}
          usersLoading={usersLoading}
          fetchUsers={fetchUsers}
          maintenanceConfig={maintenanceConfig}
          handleToggleMaintenance={handleToggleMaintenance}
          handleSetUserRouteRestriction={handleSetUserRouteRestriction}
          handleRemoveUserRouteRestriction={handleRemoveUserRouteRestriction}
          editMaintenanceMsg={editMaintenanceMsg}
          setEditMaintenanceMsg={setEditMaintenanceMsg}
          editUserMaintenanceMsg={editUserMaintenanceMsg}
          setEditUserMaintenanceMsg={setEditUserMaintenanceMsg}
          pusherStatus={pusherStatus}
          maintenanceSaving={maintenanceSaving}
        />
      )}

      {activeTab === 'impersonate' && (
        <ImpersonatorTab
          users={users}
          usersLoading={usersLoading}
          userSearch={userSearch}
          setUserSearch={setUserSearch}
          selectedRoleFilter={selectedRoleFilter}
          setSelectedRoleFilter={setSelectedRoleFilter}
          impersonatingId={impersonatingId}
          handleImpersonate={handleImpersonate}
          fetchUsers={fetchUsers}
          currentUser={currentUser}
          API_BASE={API_BASE}
          onNavigate={onNavigate}
        />
      )}

      {activeTab === 'logs' && (
        <SystemLogsTab
          setLogSubTab={setLogSubTab}
          logSubTab={logSubTab}
          serverErrorLog={serverErrorLog}
          serverLogLoading={serverLogLoading}
          setLiveTail={setLiveTail}
          liveTail={liveTail}
          fetchServerErrorLog={fetchServerErrorLog}
          setIsClearModalOpen={setIsClearModalOpen}
          filteredLogs={filteredLogs}
          setLogFilter={setLogFilter}
          logFilter={logFilter}
          setLogs={setLogs}
        />
      )}

      {activeTab === 'api-tester' && (
        <ApiTesterTab
          state={{
            testerSubTab,
            setTesterSubTab,
            apiDirectory,
            wsLiveReceived,
            pusherStatus,
            apiSearchQuery,
            setApiSearchQuery,
            apiCategoryFilter,
            setApiCategoryFilter,
            apiCategories,
            apiDirectoryLoading,
            handleSelectApi,
            selectedApi,
            reqMethod,
            setReqMethod,
            reqPath,
            setReqPath,
            rawJsonBody,
            setRawJsonBody,
            autoAttachToken,
            setAutoAttachToken,
            apiExecuting,
            apiResponse,
            handleExecuteRequest,
            fetchApiDirectory,
          }}
        />
      )}

      {activeTab === 'crons' && (
        <CronsTab
          state={{
            selectedCronTab,
            setSelectedCronTab,
            cronOutput,
            setCronOutput,
            cronHistory,
            cronLoading,
            handleRunCron,
            handleTestPing,
          }}
        />
      )}

      {activeTab === 'database' && (
        <DatabaseTab
          backupLoading={backupLoading}
          fullBackupLoading={fullBackupLoading}
          handleDownloadSnapshot={handleDownloadSnapshot}
          handleDownloadFullSystemSnapshot={handleDownloadFullSystemSnapshot}
          lastBackup={lastBackup}
          janitorStats={janitorStats}
          janitorLoading={janitorLoading}
          janitorCleaning={janitorCleaning}
          janitorScope={janitorScope}
          fetchJanitorStats={fetchJanitorStats}
          handleRunJanitorClean={handleRunJanitorClean}
          telemetry={telemetry}
        />
      )}

      {activeTab === 'editor' && <ServerCodeEditorTab />}

      {/* Clear Server Error Log Modal */}
      <ClearServerErrorLogModal
        isOpen={isClearModalOpen}
        onClose={() => setIsClearModalOpen(false)}
        onConfirm={confirmClearServerErrorLog}
        serverErrorLog={serverErrorLog}
        loading={serverLogLoading}
      />

      {/* Backup & Disaster Recovery Progress Modal */}
      <BackupProgressModal
        progressModal={progressModal}
        onClose={() => setProgressModal((prev) => ({ ...prev, isOpen: false }))}
      />
    </div>
  );
}
