#!/usr/bin/env ruby
# Refreshes _data/github.json with public stats for every repo listed in _data/software.yml.
# Uses GITHUB_TOKEN when present (higher rate limit); otherwise anonymous requests.
# Keeps the previous values for a repo if a request fails. Ruby stdlib only.

require "json"
require "net/http"
require "uri"
require "yaml"

ROOT = File.expand_path("../..", __dir__)
OUT  = File.join(ROOT, "_data", "github.json")
data = YAML.safe_load(File.read(File.join(ROOT, "_data", "software.yml")))
repos = (data.values.flatten.compact).map { |r| r["repo"] }.compact.uniq

old = File.exist?(OUT) ? JSON.parse(File.read(OUT)) : {}
out = { "repos" => {} }

repos.each do |full|
  uri = URI("https://api.github.com/repos/#{full}")
  headers = { "User-Agent" => "personal-site-github-stats", "Accept" => "application/vnd.github+json" }
  headers["Authorization"] = "Bearer #{ENV['GITHUB_TOKEN']}" if ENV["GITHUB_TOKEN"].to_s != ""
  begin
    res = Net::HTTP.start(uri.host, uri.port, use_ssl: true, open_timeout: 10, read_timeout: 20) { |h| h.get(uri.request_uri, headers) }
    raise "HTTP #{res.code}" unless res.is_a?(Net::HTTPSuccess)
    j = JSON.parse(res.body)
    out["repos"][full.downcase] = {
      "stars"    => j["stargazers_count"],
      "forks"    => j["forks_count"],
      "language" => j["language"],
      "url"      => j["html_url"]
    }
  rescue StandardError => e
    warn "#{full}: #{e.message} (keeping previous value)"
    prev = old.dig("repos", full.downcase)
    out["repos"][full.downcase] = prev if prev
  end
end

# Only rewrite the file when something changed, so quiet weeks make no commit.
if old["repos"] == out["repos"]
  puts "No GitHub stat changes."
else
  out["updated"] = Time.now.utc.strftime("%Y-%m-%d")
  File.write(OUT, JSON.pretty_generate(out) + "\n")
  puts "Wrote #{OUT} (#{out['repos'].size} repos)."
end
