"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { TaskDetailClient } from "./task-detail-client";
import type { Task, CoordinationEvent, ExecutionResult } from "@/lib/types";
import { ProxyRetryNotice } from "@/components/proxy-retry-notice";

export default function TaskPage() {
  const { id } = useParams<{ id: string }>();
  const [task, setTask] = useState<Task | null>(null);
  const [events, setEvents] = useState<CoordinationEvent[]>([]);
  const [execution, setExecution] = useState<ExecutionResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    if (!id) return;
    let active = true;
    const controller = new AbortController();

    async function loadTask(initial = false) {
      try {
        const response = await fetch(`/api/tasks/${id}`, { signal: controller.signal });
        const data = await response.json();
        if (response.status === 404) {
          if (active) {
            setTask(null);
            setNotFound(true);
            setLoadError(false);
          }
          return;
        }
        if (!response.ok) throw new Error("Task service unavailable");
        if (active) {
          setTask(data.task ?? null);
          setEvents(data.events ?? []);
          setExecution(data.execution ?? null);
          setNotFound(!data.task);
          setLoadError(false);
        }
      } catch {
        if (active && !controller.signal.aborted) setLoadError(true);
      } finally {
        if (initial && active) setLoading(false);
      }
    }

    void loadTask(true);
    const interval = setInterval(() => loadTask(), 2000);

    return () => {
      active = false;
      controller.abort();
      clearInterval(interval);
    };
  }, [id, retryKey]);

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div role="status" className="text-center space-y-3">
          <div aria-hidden="true" className="h-8 w-8 border-2 border-stellar border-t-transparent rounded-full motion-safe:animate-spin mx-auto" />
          <p className="text-muted-foreground text-sm">Loading task…</p>
        </div>
      </div>
    );
  }

  if (!task) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-xl flex-col justify-center gap-4 px-6">
        {notFound ? (
          <div className="text-center space-y-2">
            <p className="text-lg font-medium">Task not found</p>
            <p className="text-muted-foreground text-sm">ID: {id}</p>
          </div>
        ) : loadError ? (
          <p className="text-center text-lg font-medium">Unable to load task</p>
        ) : (
          <p className="text-center text-lg font-medium">Task data is unavailable</p>
        )}
        {notFound ? (
          <ProxyRetryNotice
            message="Task records are held in backend memory and may be cleared after a restart. You can retry the lookup."
            onRetry={() => {
              setLoading(true);
              setRetryKey((key) => key + 1);
            }}
          />
        ) : (
          <ProxyRetryNotice onRetry={() => {
            setLoading(true);
            setRetryKey((key) => key + 1);
          }} />
        )}
      </div>
    );
  }

  return <TaskDetailClient key={task.id} task={task} events={events} execution={execution} refreshError={loadError} />;
}
