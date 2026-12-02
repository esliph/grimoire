# Vision

## Problem

A product's domain documentation does not reach the AI agent that should
answer with it. When it does, it arrives through a manual step — someone copies, someone pastes,
someone forgets — and the agent answers about a domain that has already changed, without
anyone being able to point to where the answer came from or to go back.

## Audience

The team that writes the software and maintains the documentation alongside the code; whoever
serves users and needs to correct what the agent answers without opening a code
editor; and the operator who hosts the instance and needs to publish, measure and
roll back without depending on a third-party service.

## Success

The time between committing a change to the repository and the agent answering with it
— measured, broken down and visible in the panel (`NFR-0002`) —, with the change arriving
without anyone opening the admin panel (`FR-0024`).
