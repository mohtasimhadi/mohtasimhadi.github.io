#!/usr/bin/env ruby
# Refreshes _data/citations.json with citation counts from OpenAlex (https://openalex.org).
#
# - Per-paper counts are matched by DOI (the `doi` field, or a doi.org `preprint` URL)
#   in _data/publications.yml.
# - Author totals (citations, h-index, i10-index) come from the OpenAlex author ID in
#   _config.yml (`openalex_author`).
# - If a request fails, the previous value is kept, so a flaky API never zeroes counts.
# - `updated` only changes when a number actually changes, so quiet weeks make no commit.
#
# Usage: ruby .github/scripts/update_citations.rb   (Ruby stdlib only, no gems)

require "json"
require "net/http"
require "uri"
require "yaml"
require "date"

ROOT     = File.expand_path("../..", __dir__)
OUT      = File.join(ROOT, "_data", "citations.json")
API      = "https://api.openalex.org"
UA       = "personal-site-citation-updater (+https://github.com)"

def fetch_json(url)
  uri = URI(url)
  3.times do |attempt|
    begin
      res = Net::HTTP.start(uri.host, uri.port, use_ssl: true, open_timeout: 10, read_timeout: 20) do |http|
        http.get(uri.request_uri, "User-Agent" => UA, "Accept" => "application/json")
      end
      return JSON.parse(res.body) if res.is_a?(Net::HTTPSuccess)
      return nil if res.code == "404"
      warn "  HTTP #{res.code} for #{url}"
    rescue StandardError => e
      warn "  #{e.class}: #{e.message} for #{url}"
    end
    sleep(2**attempt)
  end
  nil
end

config = YAML.load_file(File.join(ROOT, "_config.yml"))
pubs   = YAML.load_file(File.join(ROOT, "_data", "publications.yml"))
old    = File.exist?(OUT) ? JSON.parse(File.read(OUT)) : {}

dois = []
pubs.each_value do |list|
  next unless list.is_a?(Array)
  list.each do |p|
    next unless p.is_a?(Hash)
    dois << p["doi"].to_s.strip.downcase unless p["doi"].to_s.strip.empty?
    if (m = p["preprint"].to_s.match(%r{doi\.org/(.+)\z}i))
      dois << m[1].strip.downcase
    end
  end
end
dois.uniq!

works = {}
dois.each do |doi|
  w = fetch_json("#{API}/works/doi:#{URI.encode_www_form_component(doi).gsub('%2F', '/')}")
  if w && w["cited_by_count"]
    works[doi] = { "cited_by" => w["cited_by_count"], "openalex" => w["id"] }
    puts "#{doi}: #{w['cited_by_count']}"
  elsif old.dig("works", doi)
    works[doi] = old["works"][doi]
    puts "#{doi}: kept previous (#{works[doi]['cited_by']})"
  else
    puts "#{doi}: not found in OpenAlex yet"
  end
end

author = old["author"]
if (aid = config["openalex_author"].to_s.strip) != ""
  a = fetch_json("#{API}/authors/#{aid}")
  if a
    stats = a["summary_stats"] || {}
    author = {
      "cited_by"  => a["cited_by_count"],
      "works"     => a["works_count"],
      "h_index"   => stats["h_index"],
      "i10_index" => stats["i10_index"]
    }
    puts "author: #{author}"
  end
end

data = { "updated" => old["updated"], "source" => "OpenAlex", "author" => author, "works" => works.sort.to_h }
changed = data.reject { |k, _| k == "updated" } != old.reject { |k, _| k == "updated" }
if changed || !File.exist?(OUT)
  data["updated"] = Date.today.iso8601
  File.write(OUT, JSON.pretty_generate(data) + "\n")
  puts "citations.json updated"
else
  puts "no changes"
end
