#!/usr/bin/env node
/**
 * @rika-agent/cli — TUI 入口点。
 *
 * 基于终端的 AI Agent 交互的 Ink React 应用程序。
 * 通过 HTTP/SSE 连接到 Hono 后端。
 */

import React from 'react';
import { render } from 'ink';
import { App } from './components/App.js';

render(<App />);
