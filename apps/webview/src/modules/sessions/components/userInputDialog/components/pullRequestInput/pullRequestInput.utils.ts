import {GITHUB_LABELS, PULL_REQUEST_LIST_NOTICES} from "@pkg/constants/src/gitHub.constant.ts";

import type {SessionPullRequestsDto} from "@/dtos/pullRequest.dto.ts";

export const findPullRequestNotice = (pullRequests: SessionPullRequestsDto | undefined) => {
  if (pullRequests === undefined) return GITHUB_LABELS.LISTING;
  if (pullRequests.listProblem !== undefined) return PULL_REQUEST_LIST_NOTICES[pullRequests.listProblem];
  if (pullRequests.pullRequests.length === 0) return GITHUB_LABELS.NONE_LISTED;

  return undefined;
};
