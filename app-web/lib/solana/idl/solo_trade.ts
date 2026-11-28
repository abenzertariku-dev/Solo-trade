/**
 * Program IDL in camelCase format in order to be used in JS/TS.
 *
 * Note that this is only a type helper and is not the actual IDL. The original
 * IDL can be found at `target/idl/solo_trade.json`.
 */
export type SoloTrade = {
  "address": "2L1JLjoUwKUmjKc9M6LVRNDS2SA92kAB67Z3KfZtBvJt",
  "metadata": {
    "name": "soloTrade",
    "version": "0.1.0",
    "spec": "0.1.0",
    "description": "Solo Trade: on-chain AI trading agent registry, limits, strategy fingerprint and emergency stop"
  },
  "instructions": [
    {
      "name": "emergencyStop",
      "discriminator": [
        179,
        143,
        200,
        137,
        108,
        245,
        248,
        35
      ],
      "accounts": [
        {
          "name": "agent",
          "writable": true
        },
        {
          "name": "owner",
          "signer": true,
          "relations": [
            "agent"
          ]
        }
      ],
      "args": []
    },
    {
      "name": "registerAgent",
      "discriminator": [
        135,
        157,
        66,
        195,
        2,
        113,
        175,
        30
      ],
      "accounts": [
        {
          "name": "agent",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  97,
                  103,
                  101,
                  110,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "owner"
              },
              {
                "kind": "arg",
                "path": "agentId"
              }
            ]
          }
        },
        {
          "name": "owner",
          "writable": true,
          "signer": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "agentId",
          "type": "u64"
        },
        {
          "name": "name",
          "type": "string"
        },
        {
          "name": "maxTradeBps",
          "type": "u16"
        },
        {
          "name": "maxDailyLossBps",
          "type": "u16"
        },
        {
          "name": "maxOpenPositions",
          "type": "u8"
        },
        {
          "name": "allowedTokens",
          "type": {
            "vec": "pubkey"
          }
        }
      ]
    },
    {
      "name": "setStatus",
      "discriminator": [
        181,
        184,
        224,
        203,
        193,
        29,
        177,
        224
      ],
      "accounts": [
        {
          "name": "agent",
          "writable": true
        },
        {
          "name": "owner",
          "signer": true,
          "relations": [
            "agent"
          ]
        }
      ],
      "args": [
        {
          "name": "newStatus",
          "type": {
            "defined": {
              "name": "agentStatus"
            }
          }
        }
      ]
    },
    {
      "name": "submitEvaluation",
      "discriminator": [
        216,
        88,
        152,
        86,
        73,
        107,
        153,
        93
      ],
      "accounts": [
        {
          "name": "agent",
          "writable": true
        },
        {
          "name": "owner",
          "signer": true,
          "relations": [
            "agent"
          ]
        }
      ],
      "args": [
        {
          "name": "trades",
          "type": "u32"
        },
        {
          "name": "returnBps",
          "type": "i32"
        },
        {
          "name": "maxDrawdownBps",
          "type": "u16"
        },
        {
          "name": "profitFactorX100",
          "type": "u16"
        }
      ]
    },
    {
      "name": "updateLimits",
      "discriminator": [
        89,
        37,
        137,
        60,
        75,
        70,
        48,
        194
      ],
      "accounts": [
        {
          "name": "agent",
          "writable": true
        },
        {
          "name": "owner",
          "signer": true,
          "relations": [
            "agent"
          ]
        }
      ],
      "args": [
        {
          "name": "maxTradeBps",
          "type": "u16"
        },
        {
          "name": "maxDailyLossBps",
          "type": "u16"
        },
        {
          "name": "maxOpenPositions",
          "type": "u8"
        },
        {
          "name": "allowedTokens",
          "type": {
            "vec": "pubkey"
          }
        }
      ]
    },
    {
      "name": "updateStrategy",
      "discriminator": [
        16,
        76,
        138,
        179,
        171,
        112,
        196,
        21
      ],
      "accounts": [
        {
          "name": "agent",
          "writable": true
        },
        {
          "name": "owner",
          "signer": true,
          "relations": [
            "agent"
          ]
        }
      ],
      "args": [
        {
          "name": "strategyHash",
          "type": {
            "array": [
              "u8",
              32
            ]
          }
        },
        {
          "name": "version",
          "type": "u32"
        }
      ]
    }
  ],
  "accounts": [
    {
      "name": "agent",
      "discriminator": [
        47,
        166,
        112,
        147,
        155,
        197,
        86,
        7
      ]
    }
  ],
  "events": [
    {
      "name": "agentRegistered",
      "discriminator": [
        191,
        78,
        217,
        54,
        232,
        100,
        189,
        85
      ]
    },
    {
      "name": "emergencyStopped",
      "discriminator": [
        182,
        42,
        133,
        242,
        174,
        96,
        204,
        199
      ]
    },
    {
      "name": "evaluationSubmitted",
      "discriminator": [
        255,
        99,
        101,
        136,
        239,
        201,
        85,
        182
      ]
    },
    {
      "name": "limitsUpdated",
      "discriminator": [
        160,
        131,
        108,
        76,
        91,
        80,
        118,
        137
      ]
    },
    {
      "name": "statusChanged",
      "discriminator": [
        146,
        235,
        222,
        125,
        145,
        246,
        34,
        240
      ]
    },
    {
      "name": "strategyUpdated",
      "discriminator": [
        103,
        50,
        233,
        252,
        65,
        157,
        43,
        94
      ]
    }
  ],
  "errors": [
    {
      "code": 6000,
      "name": "unauthorized",
      "msg": "Only the agent owner can perform this action"
    },
    {
      "code": 6001,
      "name": "invalidLimit",
      "msg": "A limit is outside its allowed range"
    },
    {
      "code": 6002,
      "name": "nameTooLong",
      "msg": "Agent name must be 1 to 32 bytes"
    },
    {
      "code": 6003,
      "name": "tooManyTokens",
      "msg": "An agent can list 1 to 5 allowed tokens"
    },
    {
      "code": 6004,
      "name": "staleStrategyVersion",
      "msg": "Strategy version must be greater than the current version"
    },
    {
      "code": 6005,
      "name": "invalidStatusTransition",
      "msg": "This status transition is not allowed"
    },
    {
      "code": 6006,
      "name": "agentStopped",
      "msg": "Agent is stopped"
    },
    {
      "code": 6007,
      "name": "evaluationNotMet",
      "msg": "Evaluation does not meet the eligibility thresholds"
    },
    {
      "code": 6008,
      "name": "noStrategy",
      "msg": "Agent has no approved strategy"
    }
  ],
  "types": [
    {
      "name": "agent",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "owner",
            "type": "pubkey"
          },
          {
            "name": "agentId",
            "type": "u64"
          },
          {
            "name": "name",
            "type": "string"
          },
          {
            "name": "status",
            "type": {
              "defined": {
                "name": "agentStatus"
              }
            }
          },
          {
            "name": "maxTradeBps",
            "type": "u16"
          },
          {
            "name": "maxDailyLossBps",
            "type": "u16"
          },
          {
            "name": "maxOpenPositions",
            "type": "u8"
          },
          {
            "name": "allowedTokens",
            "type": {
              "vec": "pubkey"
            }
          },
          {
            "name": "strategyHash",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "strategyVersion",
            "type": "u32"
          },
          {
            "name": "evalTrades",
            "type": "u32"
          },
          {
            "name": "evalReturnBps",
            "type": "i32"
          },
          {
            "name": "evalMaxDrawdownBps",
            "type": "u16"
          },
          {
            "name": "evalProfitFactorX100",
            "type": "u16"
          },
          {
            "name": "createdAt",
            "type": "i64"
          },
          {
            "name": "updatedAt",
            "type": "i64"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "agentRegistered",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "agent",
            "type": "pubkey"
          },
          {
            "name": "owner",
            "type": "pubkey"
          },
          {
            "name": "agentId",
            "type": "u64"
          },
          {
            "name": "name",
            "type": "string"
          }
        ]
      }
    },
    {
      "name": "agentStatus",
      "type": {
        "kind": "enum",
        "variants": [
          {
            "name": "training"
          },
          {
            "name": "eligible"
          },
          {
            "name": "paused"
          },
          {
            "name": "stopped"
          }
        ]
      }
    },
    {
      "name": "emergencyStopped",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "agent",
            "type": "pubkey"
          },
          {
            "name": "previous",
            "type": {
              "defined": {
                "name": "agentStatus"
              }
            }
          }
        ]
      }
    },
    {
      "name": "evaluationSubmitted",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "agent",
            "type": "pubkey"
          },
          {
            "name": "trades",
            "type": "u32"
          },
          {
            "name": "returnBps",
            "type": "i32"
          },
          {
            "name": "maxDrawdownBps",
            "type": "u16"
          },
          {
            "name": "profitFactorX100",
            "type": "u16"
          }
        ]
      }
    },
    {
      "name": "limitsUpdated",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "agent",
            "type": "pubkey"
          },
          {
            "name": "maxTradeBps",
            "type": "u16"
          },
          {
            "name": "maxDailyLossBps",
            "type": "u16"
          },
          {
            "name": "maxOpenPositions",
            "type": "u8"
          },
          {
            "name": "allowedTokens",
            "type": {
              "vec": "pubkey"
            }
          }
        ]
      }
    },
    {
      "name": "statusChanged",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "agent",
            "type": "pubkey"
          },
          {
            "name": "from",
            "type": {
              "defined": {
                "name": "agentStatus"
              }
            }
          },
          {
            "name": "to",
            "type": {
              "defined": {
                "name": "agentStatus"
              }
            }
          }
        ]
      }
    },
    {
      "name": "strategyUpdated",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "agent",
            "type": "pubkey"
          },
          {
            "name": "strategyHash",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "version",
            "type": "u32"
          }
        ]
      }
    }
  ],
  "constants": [
    {
      "name": "agentSeed",
      "type": "bytes",
      "value": "[97, 103, 101, 110, 116]"
    }
  ]
};
