import {Context, Schema} from "effect";

import {TaggedErrors} from "@pkg/errors/src/taggedErrors.utils.ts";

import type {Effect, Stream} from "effect";

import type {ProjectPathValueObject} from "@/valueObjects/projectPath.valueObject.ts";
import type {PullRequestStateValueObject} from "@/valueObjects/pullRequestState.valueObject.ts";
import type {PULL_REQUEST_OPEN_PLACES, PULL_REQUEST_REFERENCE_TAGS} from "@pkg/constants/src/gitHub.constant.ts";

export type PullRequestReference =
  | {readonly _tag: typeof PULL_REQUEST_REFERENCE_TAGS.BRANCH_NAME; readonly branchName: string}
  | {readonly _tag: typeof PULL_REQUEST_REFERENCE_TAGS.PULL_REQUEST_NUMBER; readonly pullRequestNumber: number};

export type PullRequestOpenPlace = (typeof PULL_REQUEST_OPEN_PLACES)[keyof typeof PULL_REQUEST_OPEN_PLACES];

export interface PullRequestLookup {
  readonly folderPath: ProjectPathValueObject;
  readonly pullRequestReference: PullRequestReference;
}

// Position counts from 1 at the stack's bottom; number is the stack's own number on GitHub.
export interface PullRequestStack {
  readonly number: number;
  readonly position: number;
  readonly size: number;
}

export interface BranchPullRequest {
  readonly baseBranchName: string;
  readonly number: number;
  readonly stack: PullRequestStack | undefined;
  readonly state: PullRequestStateValueObject;
  readonly title: string;
  readonly url: string;
}

export interface ListedPullRequest {
  readonly branchName: string;
  readonly number: number;
  readonly state: PullRequestStateValueObject;
  readonly title: string;
}

export class IGitHubInfraServiceErrors extends TaggedErrors({
  GitHubSignedOutError: {},
  PullRequestListFailedError: {},
  PullRequestLookupFailedError: {reason: Schema.String},
  PullRequestNotFoundError: {}
}) {}

export class IGitHubInfraService extends Context.Service<
  IGitHubInfraService,
  {
    // The last lookup's answer; one not looked up yet is looked up, and pullRequestChangedFolderPaths tells when.
    readonly findPullRequest: (
      pullRequestLookup: PullRequestLookup
    ) => Effect.Effect<
      BranchPullRequest,
      IGitHubInfraServiceErrors["PullRequestLookupFailedError" | "PullRequestNotFoundError"]
    >;
    readonly gitHubSignedOutProblems: Stream.Stream<IGitHubInfraServiceErrors["GitHubSignedOutError"]>;
    readonly listPullRequests: (
      folderPath: ProjectPathValueObject
    ) => Effect.Effect<
      readonly ListedPullRequest[],
      IGitHubInfraServiceErrors["GitHubSignedOutError" | "PullRequestListFailedError"]
    >;
    // VS Code falls back to the browser without the GitHub Pull Requests extension.
    readonly openPullRequest: (
      pullRequest: BranchPullRequest,
      pullRequestOpenPlace: PullRequestOpenPlace
    ) => Effect.Effect<void>;
    readonly pullRequestChangedFolderPaths: Stream.Stream<ProjectPathValueObject>;
    readonly refreshPullRequest: (pullRequestLookup: PullRequestLookup) => Effect.Effect<void>;
    // A sign-in the user cancels ends quietly.
    readonly signInToGitHub: Effect.Effect<void>;
  }
>()("aggregor-app/application/interfaces/gitHub.infraService.interface/IGitHubInfraService") {}
