import { useCallback, useEffect, useState } from 'react';

function updateCurrentTask(currentTask, taskId, updater) {
  if (!currentTask || currentTask.id !== taskId) {
    return currentTask;
  }
  return updater(currentTask);
}

export function usePdfCounter() {
  const [task, setTask] = useState(null);
  const [busyAction, setBusyAction] = useState(null);
  const [actionError, setActionError] = useState(null);

  useEffect(() => {
    const unsubscribe = window.toolbox.pdf.onTaskEvent((event) => {
      setTask((currentTask) => {
        if (event.type === 'task-progress') {
          return updateCurrentTask(currentTask, event.taskId, (activeTask) => ({
            ...activeTask,
            ...event.progress,
          }));
        }

        if (event.type === 'scan-warning') {
          return updateCurrentTask(currentTask, event.taskId, (activeTask) => {
            if (activeTask.scanWarnings.includes(event.warning)) {
              return activeTask;
            }
            return {
              ...activeTask,
              scanWarnings: [...activeTask.scanWarnings, event.warning],
            };
          });
        }

        if (event.type === 'item-added') {
          return updateCurrentTask(currentTask, event.taskId, (activeTask) => ({
            ...activeTask,
            items: [...activeTask.items, event.item],
            total: activeTask.items.length + 1,
          }));
        }

        if (event.type === 'item-updated') {
          return updateCurrentTask(currentTask, event.taskId, (activeTask) => ({
            ...activeTask,
            items: activeTask.items.map((item) => (item.id === event.item.id ? event.item : item)),
          }));
        }

        if (event.type === 'task-finished') {
          return updateCurrentTask(currentTask, event.taskId, (activeTask) => ({
            ...activeTask,
            status: event.status,
            phase: 'finished',
            currentFileNames: [],
          }));
        }

        return currentTask;
      });
    });

    return unsubscribe;
  }, []);

  const startTask = useCallback(async (selectionId) => {
    setActionError(null);
    const snapshot = await window.toolbox.pdf.startTask(selectionId);
    setTask(snapshot);
    return snapshot;
  }, []);

  const selectFiles = useCallback(async () => {
    setBusyAction('files');
    setActionError(null);
    try {
      const selection = await window.toolbox.pdf.selectFiles();
      if (selection) {
        await startTask(selection.selectionId);
      }
    } finally {
      setBusyAction(null);
    }
  }, [startTask]);

  const selectDirectory = useCallback(async () => {
    setBusyAction('directory');
    setActionError(null);
    try {
      const selection = await window.toolbox.pdf.selectDirectory();
      if (selection) {
        await startTask(selection.selectionId);
      }
    } finally {
      setBusyAction(null);
    }
  }, [startTask]);

  const selectDroppedFiles = useCallback(
    async (files) => {
      setBusyAction('drop');
      setActionError(null);
      try {
        const selection = await window.toolbox.pdf.selectDroppedFiles(files);
        if (selection) {
          await startTask(selection.selectionId);
        }
        return selection;
      } finally {
        setBusyAction(null);
      }
    },
    [startTask],
  );

  const cancelTask = useCallback(async () => {
    if (!task) {
      return;
    }
    setBusyAction('cancel');
    setActionError(null);
    try {
      const snapshot = await window.toolbox.pdf.cancelTask(task.id);
      setTask(snapshot);
    } finally {
      setBusyAction(null);
    }
  }, [task]);

  const retryFailed = useCallback(async () => {
    if (!task) {
      return;
    }
    setBusyAction('retry');
    setActionError(null);
    try {
      const snapshot = await window.toolbox.pdf.retryTask(task.id);
      setTask(snapshot);
    } finally {
      setBusyAction(null);
    }
  }, [task]);

  const clearResults = useCallback(() => {
    setTask(null);
    setActionError(null);
  }, []);

  return {
    task,
    busyAction,
    actionError,
    setActionError,
    selectFiles,
    selectDirectory,
    selectDroppedFiles,
    cancelTask,
    retryFailed,
    clearResults,
  };
}
