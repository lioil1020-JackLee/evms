#Requires -Version 7.2
[CmdletBinding()]
param(
    [Parameter(Mandatory)]
    [ValidateRange(1, [int]::MaxValue)]
    [int]$PullRequest,

    [switch]$CheckOnly
)

$ErrorActionPreference = 'Stop'
$repository = 'lioil1020-JackLee/evms'
$api = "https://api.github.com/repos/$repository"
$workflowFile = 'evms-ci.yml'
$jobName = 'Backup, migration, and billing'
$testStepName = 'Test backup, restore, migration, and billing'
$expectedRunTitle = "EVMS CI / PR $PullRequest / main"

function Invoke-GitHubApi {
    param([string]$Path, [string]$Method = 'Get', [hashtable]$Body)

    $request = @{
        Uri = "$api$Path"
        Method = $Method
        Headers = $headers
        TimeoutSec = 30
        MaximumRedirection = 0
        SkipHttpErrorCheck = $true
    }
    if ($Body) {
        $request.ContentType = 'application/json'
        $request.Body = ConvertTo-Json -InputObject $Body -Compress
    }
    $response = Invoke-WebRequest @request
    if ([int]$response.StatusCode -ne 200) {
        if ($Method -eq 'Put' -and [int]$response.StatusCode -eq 409) {
            throw 'GitHub rejected the merge because the PR head changed. Check the new commit before merging.'
        }
        throw "GitHub returned HTTP $([int]$response.StatusCode) for $Method $Path. Check repository access and the PR state."
    }
    return $response.Content | ConvertFrom-Json
}

function Assert-MergeablePullRequest {
    param($Pull)

    if ($Pull.number -ne $PullRequest -or $Pull.base.repo.full_name -ne $repository -or $Pull.base.ref -cne 'main') {
        throw "PR #$PullRequest must target $repository main."
    }
    if ($Pull.state -ne 'open' -or $Pull.draft -ne $false -or $Pull.merged -ne $false) {
        throw "PR #$PullRequest must be open and ready for review."
    }
    if ($Pull.head.sha -notmatch '^[0-9a-f]{40}$' -or !$Pull.head.repo.id -or !$Pull.head.ref -or
        $Pull.base.sha -notmatch '^[0-9a-f]{40}$') {
        throw "GitHub did not report the current head and base for PR #$PullRequest."
    }
}

try {
    $credentialRequest = "protocol=https`nhost=github.com`npath=$repository.git`n`n"
    $credential = $credentialRequest | git -c credential.interactive=never credential fill 2>$null
    if ($LASTEXITCODE -ne 0) {
        throw 'No GitHub credential available. Sign in using Git Credential Manager for this repository.'
    }
    $tokenLine = $credential | Where-Object { $_.StartsWith('password=') } | Select-Object -First 1
    if (!$tokenLine -or $tokenLine.Length -le 'password='.Length) {
        throw 'Git Credential Manager did not return a GitHub access token.'
    }
    $headers = @{
        Authorization = 'Bearer ' + $tokenLine.Substring('password='.Length)
        Accept = 'application/vnd.github+json'
        'X-GitHub-Api-Version' = '2026-03-10'
        'Cache-Control' = 'no-cache'
    }

    $pullPath = "/pulls/$PullRequest"
    $pull = Invoke-GitHubApi $pullPath
    Assert-MergeablePullRequest $pull
    $head = $pull.head.sha

    $workflowPath = "/actions/workflows/$workflowFile"
    $workflow = Invoke-GitHubApi $workflowPath
    if ($workflow.name -cne 'EVMS CI' -or $workflow.path -cne ".github/workflows/$workflowFile" -or $workflow.state -ne 'active') {
        throw 'EVMS CI is missing or inactive.'
    }

    $latestRun = $null
    $page = 1
    do {
        $results = Invoke-GitHubApi "$workflowPath/runs?event=pull_request&head_sha=$head&per_page=100&page=$page"
        $matchingRuns = $results.workflow_runs | Where-Object {
            $associatedPulls = @($_.pull_requests | Where-Object { $null -ne $_ })
            $matchingPull = $associatedPulls | Where-Object {
                $_.id -eq $pull.id -and $_.number -eq $PullRequest -and $_.base.ref -ceq 'main'
            }
            $_.event -eq 'pull_request' -and $_.workflow_id -eq $workflow.id -and $_.head_sha -eq $head -and
                $_.head_repository.id -eq $pull.head.repo.id -and $_.head_branch -ceq $pull.head.ref -and
                ($matchingPull -or ($associatedPulls.Count -eq 0 -and $_.display_title -ceq $expectedRunTitle))
        }
        foreach ($run in $matchingRuns) {
            if (!$latestRun -or $run.run_number -gt $latestRun.run_number) { $latestRun = $run }
        }
        $page++
    } while (($page - 1) * 100 -lt $results.total_count -and $results.workflow_runs.Count -eq 100)

    if (!$latestRun) {
        throw "No EVMS CI pull_request run for PR #$PullRequest at $head. Wait for a new check and retry."
    }
    $runUrl = $latestRun.html_url
    if ($latestRun.status -ne 'completed') {
        throw "EVMS CI is $($latestRun.status) for $head. Wait for it to finish. $runUrl"
    }
    if ($latestRun.conclusion -ne 'success') {
        throw "EVMS CI concluded $($latestRun.conclusion) for $head. $runUrl"
    }

    $runPath = "/actions/runs/$($latestRun.id)"
    $attempt = $latestRun.run_attempt
    $jobs = (Invoke-GitHubApi "$runPath/attempts/$attempt/jobs?per_page=100").jobs
    $job = @($jobs | Where-Object { $_.name -ceq $jobName -and $_.head_sha -eq $head })
    $testStep = @($job.steps | Where-Object { $_.name -ceq $testStepName })
    if ($job.Count -ne 1 -or $job[0].status -ne 'completed' -or $job[0].conclusion -ne 'success' -or
        $testStep.Count -ne 1 -or $testStep[0].status -ne 'completed' -or $testStep[0].conclusion -ne 'success') {
        throw "The EVMS CI test job or test step did not complete successfully. $runUrl"
    }

    $currentPull = Invoke-GitHubApi $pullPath
    Assert-MergeablePullRequest $currentPull
    if ($currentPull.head.sha -ne $head -or $currentPull.base.sha -ne $pull.base.sha) {
        throw 'The PR head or base changed during verification. Run the script again.'
    }
    $currentRun = Invoke-GitHubApi $runPath
    if ($currentRun.run_attempt -ne $attempt -or $currentRun.status -ne 'completed' -or $currentRun.conclusion -ne 'success') {
        throw "The EVMS CI run changed during verification. Check the latest attempt. $runUrl"
    }
    Write-Output "EVMS CI passed for PR #$PullRequest at $head. $runUrl"

    if (!$CheckOnly) {
        $merged = Invoke-GitHubApi "$pullPath/merge" -Method Put -Body @{ sha = $head; merge_method = 'squash' }
        if (!$merged.merged -or $merged.sha -notmatch '^[0-9a-f]{40}$') {
            throw "GitHub did not confirm the merge of PR #$PullRequest. Check the PR before retrying."
        }
        Write-Output "Merged PR #$PullRequest into main as $($merged.sha)."
    }
} catch {
    Write-Error -ErrorAction Continue "EVMS merge stopped. $($_.Exception.Message)"
    exit 1
}
