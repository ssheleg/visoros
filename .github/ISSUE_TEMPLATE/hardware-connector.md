---
name: Hardware connector
about: Propose a read-only adapter for a board, peripheral or sensor
title: "[Hardware] "
---

## Hardware

Model, revision, firmware family, public protocol reference and transport.
Include voltage, current, required isolation and permissions. Omit unique IDs.

## Smallest useful read

Give a synthetic request and expected response. How will the connector tell
two identical boards apart? Which operations must always be refused?

## Failure cases

Describe the response to a busy port, revoked permission, disconnect, timeout
and ESTOP. Include a plan for testing with a mock transport.
