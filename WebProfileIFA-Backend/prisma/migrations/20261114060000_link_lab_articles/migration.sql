-- Links the lab articles to each other as "related articles", in both directions.
-- Safe to re-run: pairs are inserted with OR IGNORE and only when both posts exist.

INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'blockchain-cara-kerja-hash-sampai-konsensus' AND y."slug" = 'socket-programming-tcp-udp-simulator';
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'blockchain-cara-kerja-hash-sampai-konsensus' AND y."slug" = 'static-routing-rip-ospf-bgp-cisco';
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'dijkstra-bellman-ford-routing-jaringan' AND y."slug" = 'socket-programming-tcp-udp-simulator';
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'dijkstra-bellman-ford-routing-jaringan' AND y."slug" = 'vlan-trunk-inter-vlan-routing-cisco';
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'dijkstra-bellman-ford-routing-jaringan' AND y."slug" = 'static-routing-rip-ospf-bgp-cisco';
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'socket-programming-tcp-udp-simulator' AND y."slug" = 'dijkstra-bellman-ford-routing-jaringan';
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'socket-programming-tcp-udp-simulator' AND y."slug" = 'vlan-trunk-inter-vlan-routing-cisco';
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'socket-programming-tcp-udp-simulator' AND y."slug" = 'blockchain-cara-kerja-hash-sampai-konsensus';
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'static-routing-rip-ospf-bgp-cisco' AND y."slug" = 'dijkstra-bellman-ford-routing-jaringan';
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'static-routing-rip-ospf-bgp-cisco' AND y."slug" = 'vlan-trunk-inter-vlan-routing-cisco';
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'static-routing-rip-ospf-bgp-cisco' AND y."slug" = 'blockchain-cara-kerja-hash-sampai-konsensus';
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'vlan-trunk-inter-vlan-routing-cisco' AND y."slug" = 'socket-programming-tcp-udp-simulator';
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'vlan-trunk-inter-vlan-routing-cisco' AND y."slug" = 'dijkstra-bellman-ford-routing-jaringan';
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'vlan-trunk-inter-vlan-routing-cisco' AND y."slug" = 'static-routing-rip-ospf-bgp-cisco';
