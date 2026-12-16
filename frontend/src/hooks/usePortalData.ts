import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { complaintsService, ListComplaintsParams } from '@/src/services/complaints';
import { duplicatesService } from '@/src/services/duplicates';
import { incidentsService, ListIncidentsParams } from '@/src/services/incidents';
import { assignmentsService, ListAssignmentsParams } from '@/src/services/assignments';
import { analyticsService } from '@/src/services/analytics';
import { useAuth } from '@/src/contexts/AuthContext';
import {
  CreateAssignmentPayload,
  CreateComplaintPayload,
  CreateIncidentPayload,
  UpdateAssignmentPayload,
  UpdateComplaintPayload,
  UpdateIncidentStatusPayload,
} from '@/src/types';

export function useComplaints(params?: ListComplaintsParams) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['complaints', user?.id, params],
    queryFn: () => complaintsService.getComplaints(params),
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
      queryClient.invalidateQueries({ queryKey: ['assignments'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
    },
  });
}

export function useUpdateComplaint() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: UpdateComplaintPayload;
    }) => complaintsService.updateComplaint(id, payload),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['complaints'] });
      queryClient.invalidateQueries({ queryKey: ['complaint', variables.id] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
    },
  });
}

export function useDeleteComplaint() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => complaintsService.deleteComplaint(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['complaints'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
    },
  });
}

export function useRetryComplaintAnalysis() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => complaintsService.retryAnalysis(id),
    onSuccess: (updated, id) => {
      queryClient.setQueryData(['complaint', id], updated);
      queryClient.invalidateQueries({ queryKey: ['complaints'] });
      queryClient.invalidateQueries({ queryKey: ['incidents'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
    },
  });
}

export function useDuplicateMatches(complaintId?: string) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['duplicates', complaintId],
    queryFn: () => duplicatesService.getDuplicates(complaintId!),
    enabled: Boolean(user && complaintId),
  });
}

export function useDetectDuplicates() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (complaintId: string) =>
      duplicatesService.detectDuplicates(complaintId),
    onSuccess: (matches, complaintId) => {
      queryClient.setQueryData(['duplicates', complaintId], matches);
    },
  });
}

export function useReviewDuplicate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      matchId,
      status,
    }: {
      matchId: string;
      status: 'confirmed' | 'dismissed';
      complaintId?: string;
    }) => duplicatesService.reviewDuplicate(matchId, status),
    onSuccess: (_updated, variables) => {
      if (variables.complaintId) {
        queryClient.invalidateQueries({
          queryKey: ['duplicates', variables.complaintId],
        });
      } else {
        queryClient.invalidateQueries({ queryKey: ['duplicates'] });
      }
    },
  });
}

export function useIncidents(params?: ListIncidentsParams) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['incidents', user?.id, params],
    queryFn: () => incidentsService.getIncidents(params),
    enabled: Boolean(user),
  });
}

export function useIncidentDetail(id?: string) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['incident', id],
    queryFn: () => incidentsService.getIncidentById(id!),
    enabled: Boolean(user && id),
  });
}

export function useCreateIncident() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateIncidentPayload) =>
      incidentsService.createIncident(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['incidents'] });
      queryClient.invalidateQueries({ queryKey: ['complaints'] });
      queryClient.invalidateQueries({ queryKey: ['complaint'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
    },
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
      queryClient.invalidateQueries({ queryKey: ['complaint'] });
      queryClient.invalidateQueries({ queryKey: ['assignments'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
    },
  });
}

export function useAssignments(params?: ListAssignmentsParams) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['assignments', user?.id, params],
    queryFn: () => assignmentsService.getAssignments(params),
    enabled: Boolean(user),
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
      queryClient.invalidateQueries({ queryKey: ['incident'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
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

export function useTrendsAnalytics(days = 14) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['analytics', 'trends', days],
    queryFn: () => analyticsService.getTrends(days),
    enabled: user?.role === 'admin',
  });
}
