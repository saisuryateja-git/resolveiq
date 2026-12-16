import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { complaintsService } from '@/src/services/complaints';
import { incidentsService } from '@/src/services/incidents';
import { assignmentsService } from '@/src/services/assignments';
import { analyticsService } from '@/src/services/analytics';
import { useAuth } from '@/src/contexts/AuthContext';
import {
  CreateAssignmentPayload,
  CreateComplaintPayload,
  UpdateAssignmentPayload,
  UpdateIncidentStatusPayload,
} from '@/src/types';

export function useComplaints() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['complaints', user?.id],
    queryFn: () => complaintsService.getComplaints(),
    enabled: Boolean(user),
  });
}

export function useComplaintDetail(id?: string) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['complaint', id],
    queryFn: () => complaintsService.getComplaintById(id!),
    enabled: Boolean(user && id),
  });
}

export function useCreateComplaint() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateComplaintPayload) =>
      complaintsService.createComplaint(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['complaints'] });
      queryClient.invalidateQueries({ queryKey: ['incidents'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
    },
  });
}

export function useIncidents() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['incidents'],
    queryFn: () => incidentsService.getIncidents(),
    enabled: user?.role === 'admin',
  });
}

export function useIncidentDetail(id?: string) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['incident', id],
    queryFn: () => incidentsService.getIncidentById(id!),
    enabled: Boolean(user?.role === 'admin' && id),
  });
}

export function useUpdateIncidentStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: UpdateIncidentStatusPayload;
    }) => incidentsService.updateIncidentStatus(id, payload),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['incidents'] });
      queryClient.invalidateQueries({ queryKey: ['incident', variables.id] });
      queryClient.invalidateQueries({ queryKey: ['complaints'] });
      queryClient.invalidateQueries({ queryKey: ['assignments'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
    },
  });
}

export function useAssignments() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['assignments'],
    queryFn: () => assignmentsService.getAssignments(),
    enabled: user?.role === 'admin',
  });
}

export function useCreateAssignment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateAssignmentPayload) =>
      assignmentsService.createAssignment(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['assignments'] });
      queryClient.invalidateQueries({ queryKey: ['incidents'] });
      queryClient.invalidateQueries({ queryKey: ['incident'] });
      queryClient.invalidateQueries({ queryKey: ['complaints'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
    },
  });
}

export function useUpdateAssignment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: UpdateAssignmentPayload;
    }) => assignmentsService.updateAssignment(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['assignments'] });
      queryClient.invalidateQueries({ queryKey: ['incidents'] });
    },
  });
}

export function useAnalyticsOverview() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['analytics', 'overview'],
    queryFn: () => analyticsService.getOverview(),
    enabled: user?.role === 'admin',
  });
}

export function useDepartmentAnalytics() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['analytics', 'departments'],
    queryFn: () => analyticsService.getDepartments(),
    enabled: user?.role === 'admin',
  });
}

export function useTrendsAnalytics() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['analytics', 'trends'],
    queryFn: () => analyticsService.getTrends(),
    enabled: user?.role === 'admin',
  });
}
