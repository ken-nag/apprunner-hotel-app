# CDK Infrastructure Project Index

## 📁 Project Structure

```
cdk-infrastructure/
├── bin/
│   └── app.ts                                    # CDK application entry point
├── lib/
│   └── apprunner-hotel-infrastructure-stack.ts   # Main infrastructure stack
├── .env.example                                   # Example environment variables
├── .gitignore                                     # Git ignore rules
├── cdk.context.json                               # CDK context configuration
├── cdk.json                                       # CDK project configuration
├── package.json                                   # Node.js dependencies and scripts
├── tsconfig.json                                  # TypeScript configuration
├── CLOUDFORMATION_TO_CDK_MAPPING.md              # Resource mapping guide
├── INDEX.md                                       # This file
├── OUTPUTS_COMPARISON.md                          # CloudFormation vs CDK outputs
├── QUICKSTART.md                                  # Quick deployment guide
└── README.md                                      # Comprehensive documentation

After installation:
├── node_modules/                                  # Dependencies (not in git)
└── cdk.out/                                       # CDK build artifacts (not in git)
```

## 📄 Documentation Files

### Essential Reading
1. **[QUICKSTART.md](./QUICKSTART.md)** - Start here for rapid deployment
2. **[README.md](./README.md)** - Complete documentation and reference
3. **[CLOUDFORMATION_TO_CDK_MAPPING.md](./CLOUDFORMATION_TO_CDK_MAPPING.md)** - CloudFormation comparison

### Reference Documentation
4. **[OUTPUTS_COMPARISON.md](./OUTPUTS_COMPARISON.md)** - Stack outputs explained
5. **[INDEX.md](./INDEX.md)** - This file - project navigation

## 🚀 Quick Links

### Getting Started
- [Installation Steps](./QUICKSTART.md#1-install-dependencies)
- [First Deployment](./QUICKSTART.md#4-deploy-infrastructure)
- [Prerequisites](./README.md#prerequisites)

### Configuration
- [Environment Variables](./.env.example)
- [CDK Context](./cdk.context.json)
- [Customization Options](./README.md#customization)

### Development
- [TypeScript Stack Definition](./lib/apprunner-hotel-infrastructure-stack.ts)
- [CDK App Entry Point](./bin/app.ts)
- [Build and Watch](./QUICKSTART.md#common-commands)

### Deployment & Operations
- [Deploy Command](./QUICKSTART.md#4-deploy-infrastructure)
- [View Outputs](./OUTPUTS_COMPARISON.md#retrieving-all-outputs)
- [Cleanup Instructions](./QUICKSTART.md#7-cleanup)

## 🏗️ Infrastructure Components

### Network Layer
- **VPC**: 10.0.0.0/16 CIDR block
- **Public Subnets**: 3 across AZs (10.0.0.0/24, 10.0.1.0/24, 10.0.2.0/24)
- **Private Subnets**: 3 across AZs (10.0.3.0/24, 10.0.4.0/24, 10.0.5.0/24)
- **Internet Gateway**: Public subnet routing
- **NAT Gateway**: Private subnet egress

### Security
- **App Runner Security Group**: Egress for service
- **RDS Security Group**: Port 3306 from App Runner
- **IAM Roles**: ECR access and instance execution

### Database
- **RDS Aurora MySQL 5.7**: Multi-AZ cluster
- **Instance Type**: db.t4g.medium
- **Encryption**: Enabled
- **Backup**: Automated

### Secrets & Configuration
- **Secrets Manager**: Database credentials with rotation
- **SSM Parameter**: Hotel name configuration

### App Runner Integration
- **VPC Connector**: Private VPC access
- **IAM Roles**: Service execution permissions

## 📊 Resource Comparison

| Aspect | CloudFormation | CDK |
|--------|---------------|-----|
| Lines of Code | ~500 YAML | ~300 TypeScript |
| VPC Definition | Manual (20+ resources) | 1 construct (automatic) |
| Type Safety | ❌ Runtime only | ✅ Compile-time |
| Auto-complete | ❌ No | ✅ Yes |
| Reusability | Limited | High |
| Testing | Difficult | Easy |
| Stack Outputs | 2 | 10 |

## 🔧 Common Tasks

### Initial Setup
```bash
npm install
cdk bootstrap
```

### Development Workflow
```bash
npm run build    # Compile TypeScript
npm run watch    # Auto-compile on changes
npm run synth    # Generate CloudFormation
```

### Deployment
```bash
cdk diff         # Preview changes
cdk deploy       # Deploy to AWS
```

### Maintenance
```bash
cdk destroy      # Remove all resources
cdk doctor       # Check CDK environment
```

## 📝 Source Files

### TypeScript Source
- **[bin/app.ts](./bin/app.ts)** (25 lines)
  - CDK app initialization
  - Configuration loading
  - Stack instantiation

- **[lib/apprunner-hotel-infrastructure-stack.ts](./lib/apprunner-hotel-infrastructure-stack.ts)** (299 lines)
  - VPC and networking
  - Security groups
  - RDS Aurora cluster
  - Secrets Manager
  - IAM roles and policies
  - App Runner VPC connector
  - Stack outputs

### Configuration Files
- **[package.json](./package.json)** - Dependencies and scripts
- **[tsconfig.json](./tsconfig.json)** - TypeScript compiler options
- **[cdk.json](./cdk.json)** - CDK project configuration
- **[cdk.context.json](./cdk.context.json)** - Context values

## 🎯 Use Cases

### Deploying Infrastructure
1. Review [QUICKSTART.md](./QUICKSTART.md)
2. Follow installation steps
3. Run `cdk deploy`
4. Note output values

### Understanding Resources
1. Read [README.md](./README.md) architecture section
2. Review [CLOUDFORMATION_TO_CDK_MAPPING.md](./CLOUDFORMATION_TO_CDK_MAPPING.md)
3. Examine stack source code

### Creating App Runner Service
1. Deploy this stack
2. Retrieve outputs from [OUTPUTS_COMPARISON.md](./OUTPUTS_COMPARISON.md)
3. Use example script for service creation

### Customizing Infrastructure
1. Review [README.md](./README.md) customization section
2. Modify stack parameters
3. Run `cdk diff` to preview changes
4. Deploy with `cdk deploy`

### Troubleshooting
1. Check [README.md](./README.md) troubleshooting section
2. Run `cdk doctor` for environment issues
3. Use `cdk synth` to validate template
4. Review CloudFormation console for deployment errors

## 💰 Cost Information

See [README.md - Cost Considerations](./README.md#cost-considerations) for:
- Monthly cost estimates
- Primary cost drivers
- Development optimization tips
- Production considerations

## 🔗 External Resources

- [AWS CDK Documentation](https://docs.aws.amazon.com/cdk/latest/guide/home.html)
- [AWS App Runner Documentation](https://docs.aws.amazon.com/apprunner/latest/dg/what-is-apprunner.html)
- [CDK TypeScript API Reference](https://docs.aws.amazon.com/cdk/api/v2/docs/aws-construct-library.html)
- [RDS Aurora Best Practices](https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/Aurora.BestPractices.html)

## 📞 Support

For issues or questions:
1. Check documentation files listed above
2. Review CloudFormation events in AWS Console
3. Examine CDK synthesis output: `cdk synth`
4. Check TypeScript compilation: `npm run build`

## ✅ Checklist for New Users

- [ ] Read [QUICKSTART.md](./QUICKSTART.md)
- [ ] Install prerequisites (Node.js, AWS CLI, CDK)
- [ ] Run `npm install`
- [ ] Configure AWS credentials
- [ ] Run `cdk bootstrap` (first time only)
- [ ] Review [README.md](./README.md) for full details
- [ ] Run `cdk synth` to validate
- [ ] Run `cdk diff` to preview
- [ ] Run `cdk deploy` to create infrastructure
- [ ] Save output values for App Runner configuration
- [ ] Review [OUTPUTS_COMPARISON.md](./OUTPUTS_COMPARISON.md) for usage

## 🔄 Update History

| Version | Date | Changes |
|---------|------|---------|
| 1.0.0 | 2025-12-04 | Initial CDK implementation |

## 📄 License

This code is made available under the MIT-0 license.

---

**Next Steps**: Start with [QUICKSTART.md](./QUICKSTART.md) for rapid deployment!
