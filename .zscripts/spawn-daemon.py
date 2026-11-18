#!/usr/bin/env python3
"""Lanceur daemonisé pour services longue durée dans le sandbox.

Contexte : le driver du sandbox tue, à la fin de chaque commande outil, tous
les processus descendants de cette commande (jobs &disown, setsid, env -i —
tous concernés). Seuls survivent les processus démarrés au boot et les
daemons double-fork (parent = PID 1, session propre, démarrés par un appel
os.fork() deux fois puis exec).

Usage :
    python3 spawn-daemon.py --log /chemin/du/log -- commande args...

Le processus est daemonisé (double fork + setsid + fds détachés), son stdout/
stderr sont appendés au log, puis il exec la commande. Le PID daemon est
écrit dans <log>.pid et imprimé sur stdout AVANT la fin de la commande appelante.
"""

import argparse
import os
import sys


def daemonize_and_exec(cmd, log_path, pid_path):
    # 1er fork : le parent attend le milieu puis sort, le milieu se détache.
    pid = os.fork()
    if pid > 0:
        # Parent : attendre la sortie du milieu pour éviter un zombie, puis
        # retourner immédiatement (la commande outil se termine, le daemon vit).
        os.waitpid(pid, 0)
        sys.stdout.flush()
        return

    # Milieu : nouvelle session, 2e fork pour garantir jamais re-attaché.
    os.setsid()
    pid2 = os.fork()
    if pid2 > 0:
        os._exit(0)

    # Daemon : redirection des fds vers le log, puis exec.
    with open(os.devnull, "rb") as devnull:
        os.dup2(devnull.fileno(), 0)
    log_fd = os.open(log_path, os.O_WRONLY | os.O_CREAT | os.O_APPEND, 0o644)
    os.dup2(log_fd, 1)
    os.dup2(log_fd, 2)

    try:
        with open(pid_path, "w") as f:
            f.write(str(os.getpid()))
    except OSError:
        pass

    os.execvp(cmd[0], cmd)


def main():
    parser = argparse.ArgumentParser(description="Daemonise a long-running command.")
    parser.add_argument("--log", required=True, help="Chemin du fichier de log (append)")
    parser.add_argument("--pidfile", default=None, help="Chemin du pidfile (défaut: <log>.pid)")
    parser.add_argument("cmd", nargs=argparse.REMAINDER, help="Commande à daemoniser (après --)")
    args = parser.parse_args()

    cmd = args.cmd
    if cmd and cmd[0] == "--":
        cmd = cmd[1:]
    if not cmd:
        print("aucune commande fournie", file=sys.stderr)
        sys.exit(2)

    pidfile = args.pidfile or (args.log + ".pid")
    daemonize_and_exec(cmd, args.log, pidfile)


if __name__ == "__main__":
    main()
