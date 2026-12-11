export interface GitHubRemoteRepository {
  readonly owner: string;
  readonly repository: string;
}

// headOwner is origin's owner, which differs from the repository's when the project is a fork.
export interface GitHubRepositories {
  readonly headOwner: string;
  readonly repository: GitHubRemoteRepository;
}
